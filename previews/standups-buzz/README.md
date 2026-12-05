# Standups: Buzz-native look (preview branch)

A few parts of Standups looked different from the rest of Buzz and from EL Hub and Linear, which now follow Buzz's own design. This branch restyles Standups to match, so everything feels cohesive. It changes the look only: no behaviour, data or permissions change, and the pinned el-lander design system is untouched. Colours come from the Enrich Layer theme first, Buzz's own values otherwise.

Not released. Nothing here is on `main`.

## What changes

- **Blockers**: rounded amber panels instead of a square box with a left stripe.
- **Team list**: round initial avatars (amber when blocked), rounded rows that highlight on hover, no divider lines.
- **Summary**: `4 / 8 checked in` stays prominent; the other counts become small pills.
- **Standup posts**: a rounded card like Buzz's forwarded messages; the Blockers section is an amber panel.
- **Composer buttons**: Check in, Check out and Team status as one row of matching capsules (Check in prominent; the other two subtle), each with an icon and a short subtitle; the row wraps cleanly in narrow panes.
- **Check-in dialog**: a rounded Buzz dialog.

## Screenshots

Before (main) on the left or top, after (this branch) on the right or below.

- Composer buttons, close-up, dark and light, normal and narrow: [buttons.png](buttons.png)
- Conversation and Standups page, dark: [standups-dark.png](standups-dark.png), light: [standups-light.png](standups-light.png)
- Check-in dialog, Buzz references and narrow panes, dark: [standups-dark-2.png](standups-dark-2.png), light: [standups-light-2.png](standups-light-2.png)

![Composer buttons](buttons.png)
![Standups, dark](standups-dark.png)
