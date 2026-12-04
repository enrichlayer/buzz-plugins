# el-unfurl

Optional link previews for Buzz Desktop 1.0.11. In [EL Hub](../README.md#install-el-hub), choose **Optional → el-unfurl → Install**. To install directly from Git, use this repository, branch `main`, folder `unfurl`. Review the three HTTPS origins and select **Install plugin**.

Already using a local copy? The plugin ID is still `enrichlayer.unfurl`. Follow [Switch an existing installation to public main](../README.md#switch-an-existing-installation-to-public-main).

When Buzz displays a public X or Twitter post link, this device requests its author and text from `publish.x.com` using the post ID. For media links it requests metadata from `cdn.syndication.twimg.com` and up to four small photos or video thumbnails from `pbs.twimg.com`. X sees your IP address and the requested IDs. Media flagged sensitive is skipped. Each viewer enables the plugin individually. The in-memory cache reuses results for five minutes. Preview content is absent from Buzz message storage and search.

Click the card or press Enter while it has focus to open the original link for the full post, photos or video. Unavailable posts keep their ordinary link. Use angle brackets around a URL to suppress a preview in Buzz.
