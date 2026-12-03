import Foundation
import Security

let maxRequestBytes = 1_048_576
let maxResponseBytes = 16 * 1_048_576
let linearEndpoint = URL(string: "https://api.linear.app/graphql")!

enum HelperError: LocalizedError {
    case message(String)

    var errorDescription: String? {
        switch self {
        case .message(let value): value
        }
    }
}

struct KeychainStore {
    let service: String
    let account = "default"

    private var baseQuery: [String: Any] {
        [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
        ]
    }

    func configured() -> Bool {
        (try? read()) != nil
    }

    func read() throws -> String? {
        var query = baseQuery
        query[kSecReturnData as String] = true
        query[kSecMatchLimit as String] = kSecMatchLimitOne
        var result: CFTypeRef?
        let status = SecItemCopyMatching(query as CFDictionary, &result)
        if status == errSecItemNotFound { return nil }
        guard status == errSecSuccess else {
            throw HelperError.message("Keychain read failed (OSStatus \(status)).")
        }
        guard let data = result as? Data, let token = String(data: data, encoding: .utf8) else {
            throw HelperError.message("Keychain returned an unreadable credential.")
        }
        return token
    }

    func save(_ token: String) throws {
        guard !token.isEmpty, token.utf8.count <= 4096 else {
            throw HelperError.message("The Linear API key is empty or too long.")
        }
        let data = Data(token.utf8)
        var attributes = baseQuery
        attributes[kSecValueData as String] = data
        attributes[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        var status = SecItemAdd(attributes as CFDictionary, nil)
        if status == errSecDuplicateItem {
            status = SecItemUpdate(
                baseQuery as CFDictionary,
                [kSecValueData as String: data] as CFDictionary
            )
        }
        guard status == errSecSuccess else {
            throw HelperError.message("Keychain save failed (OSStatus \(status)).")
        }
    }

    func delete() throws {
        let status = SecItemDelete(baseQuery as CFDictionary)
        guard status == errSecSuccess || status == errSecItemNotFound else {
            throw HelperError.message("Keychain removal failed (OSStatus \(status)).")
        }
    }
}

final class LinearRequest: NSObject, URLSessionDataDelegate {
    private let store: KeychainStore
    private var responseData = Data()
    private var responseStatus = 0
    private var responseError: Error?
    private var completion: (() -> Void)?

    init(store: KeychainStore) {
        self.store = store
    }

    func perform(query: String, variables: [String: Any]) throws -> [String: Any] {
        guard let token = try store.read() else {
            throw HelperError.message("No Linear API key is saved in Keychain.")
        }
        let body = try JSONSerialization.data(withJSONObject: ["query": query, "variables": variables])
        guard body.count <= maxRequestBytes else {
            throw HelperError.message("The Linear request is too large.")
        }
        var request = URLRequest(url: linearEndpoint)
        request.httpMethod = "POST"
        request.httpBody = body
        request.timeoutInterval = 30
        request.cachePolicy = .reloadIgnoringLocalCacheData
        request.httpShouldHandleCookies = false
        request.setValue(token, forHTTPHeaderField: "Authorization")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")

        let configuration = URLSessionConfiguration.ephemeral
        configuration.httpCookieStorage = nil
        configuration.httpShouldSetCookies = false
        configuration.urlCache = nil
        configuration.timeoutIntervalForRequest = 30
        configuration.timeoutIntervalForResource = 30
        let semaphore = DispatchSemaphore(value: 0)
        completion = { semaphore.signal() }
        let session = URLSession(configuration: configuration, delegate: self, delegateQueue: nil)
        let task = session.dataTask(with: request)
        task.resume()
        semaphore.wait()
        session.finishTasksAndInvalidate()
        if let responseError { throw responseError }
        guard responseStatus > 0 else {
            throw HelperError.message("Linear returned no HTTP response.")
        }
        guard let text = String(data: responseData, encoding: .utf8) else {
            throw HelperError.message("Linear returned a non-UTF-8 response.")
        }
        return ["status": responseStatus, "headers": [:], "body": text]
    }

    func urlSession(
        _ session: URLSession,
        task: URLSessionTask,
        willPerformHTTPRedirection response: HTTPURLResponse,
        newRequest request: URLRequest,
        completionHandler: @escaping (URLRequest?) -> Void
    ) {
        // Never forward the credential to another origin or an unexpected path.
        completionHandler(nil)
    }

    func urlSession(
        _ session: URLSession,
        dataTask: URLSessionDataTask,
        didReceive response: URLResponse,
        completionHandler: @escaping (URLSession.ResponseDisposition) -> Void
    ) {
        guard let http = response as? HTTPURLResponse else {
            responseError = HelperError.message("Linear returned a non-HTTP response.")
            completionHandler(.cancel)
            return
        }
        responseStatus = http.statusCode
        if response.expectedContentLength > Int64(maxResponseBytes) {
            responseError = HelperError.message("Linear returned an oversized response.")
            completionHandler(.cancel)
            return
        }
        completionHandler(.allow)
    }

    func urlSession(_ session: URLSession, dataTask: URLSessionDataTask, didReceive data: Data) {
        responseData.append(data)
        if responseData.count > maxResponseBytes {
            responseError = HelperError.message("Linear returned an oversized response.")
            dataTask.cancel()
        }
    }

    func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
        if responseError == nil, error != nil {
            responseError = HelperError.message("Could not reach Linear. Check the native helper's connection.")
        }
        completion?()
    }
}

let environment = ProcessInfo.processInfo.environment
let store = KeychainStore(
    service: environment["ENRICHLAYER_LINEAR_KEYCHAIN_SERVICE"] ?? "com.enrichlayer.linear"
)

func write(_ object: [String: Any]) throws {
    let data = try JSONSerialization.data(withJSONObject: object, options: [.sortedKeys])
    var line = data
    line.append(0x0a)
    try FileHandle.standardOutput.write(contentsOf: line)
}

func response(id: String, result: @autoclosure () throws -> [String: Any]) {
    do {
        try write(["id": id, "ok": true, "result": try result()])
    } catch {
        let message = (error as? LocalizedError)?.errorDescription ?? "The native helper request failed."
        try? write(["id": id, "ok": false, "error": message])
    }
}

func handle(_ request: [String: Any]) throws {
    guard let id = request["id"] as? String, !id.isEmpty, id.utf8.count <= 128 else {
        throw HelperError.message("Every request needs a bounded string id.")
    }
    guard let operation = request["op"] as? String else {
        throw HelperError.message("Every request needs an operation.")
    }
    switch operation {
    case "status":
        response(id: id, result: ["configured": store.configured()])
    case "set":
        guard let token = request["token"] as? String else {
            throw HelperError.message("Set requires a token string.")
        }
        try response(id: id, result: {
            try store.save(token)
            return ["configured": true]
        }())
    case "delete":
        try response(id: id, result: {
            try store.delete()
            return ["configured": false]
        }())
    case "graphql":
        guard let query = request["query"] as? String, !query.isEmpty else {
            throw HelperError.message("GraphQL requires a query string.")
        }
        let variables = request["variables"] as? [String: Any] ?? [:]
        guard JSONSerialization.isValidJSONObject(variables) else {
            throw HelperError.message("GraphQL variables must be a JSON object.")
        }
        let client = LinearRequest(store: store)
        response(id: id, result: try client.perform(query: query, variables: variables))
    default:
        throw HelperError.message("Unknown native helper operation.")
    }
}

func runCLI() throws {
    let arguments = CommandLine.arguments.dropFirst()
    guard let command = arguments.first else {
        var buffered = Data()
        while true {
            // Read what is available: a persistent IPC client keeps stdin open.
            let chunk = FileHandle.standardInput.availableData
            if chunk.isEmpty {
                if !buffered.isEmpty {
                    throw HelperError.message("The final request is not newline terminated.")
                }
                break
            }
            buffered.append(chunk)
            if buffered.count > maxRequestBytes {
                throw HelperError.message("The native helper request is too large.")
            }
            while let newline = buffered.firstIndex(of: 0x0a) {
                var line = buffered.prefix(upTo: newline)
                buffered.removeSubrange(...newline)
                if line.last == 0x0d { line = line.dropLast() }
                if line.isEmpty { continue }
                let request = try JSONSerialization.jsonObject(with: Data(line))
                guard let object = request as? [String: Any] else {
                    throw HelperError.message("Each request must be a JSON object.")
                }
                try handle(object)
            }
        }
        return
    }
    switch command {
    case "--status":
        try write(["configured": store.configured()])
    case "--set":
        guard let token = readLine(strippingNewline: true)?.trimmingCharacters(in: .whitespacesAndNewlines) else {
            throw HelperError.message("No Linear API key was supplied on standard input.")
        }
        try store.save(token)
        try write(["configured": true])
    case "--delete":
        try store.delete()
        try write(["configured": false])
    case "--help":
        print("enrichlayer-linear-credentials [--status|--set|--delete]\nWith no arguments, reads JSON-lines requests on stdin.")
    default:
        throw HelperError.message("Unknown argument. Use --help.")
    }
}

do {
    try runCLI()
} catch {
    let message = (error as? LocalizedError)?.errorDescription ?? "The native helper failed."
    FileHandle.standardError.write(Data("enrichlayer-linear-credentials: \(message)\n".utf8))
    exit(1)
}
