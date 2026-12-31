# Pocket Speaker

Free Windows software that plays your PC's audio on a phone, through the phone's browser. No phone app, no account, no cloud relay.

## [Download Pocket Speaker 1.0.2 for Windows](https://github.com/umerraza28/pocket-speaker-releases/releases/latest/download/PocketSpeaker-Setup.exe)

[Release notes](https://github.com/umerraza28/pocket-speaker-releases/releases/latest)

The installer isn't code-signed yet, so Windows may warn you about it. If you're not comfortable, it's fine to stop there. You can [check the file](#verify-your-download) first.

## Set it up

1. Run `PocketSpeaker-Setup.exe` and finish setup.
2. Open **Pocket Speaker**. If Windows Firewall asks, allow it on **private networks only**.
3. Connect your phone to the same network. Scan the QR code and open the link.
4. Tap **Listen on this phone**, then play something on your PC.

Closing the PC window stops sharing.

## Requirements

- 64-bit Windows 10 or 11. Installs for your account only. Allowing it through Windows Firewall may need an administrator.
- A phone with a web browser.
- PC and phone on the same local network.

## Limits

- **Live mode** (usual default) has the shortest delay, and the screen should stay on.
- **Background mode** is meant to play with an iPhone locked, and adds a few seconds of delay. It needs a stereo or mono Windows output.
- The delay has not been measured. It isn't for gaming or tight lip-sync.
- The developer has tried it on Android and on iPhone, including Safari and Opera, and it worked. Home Wi-Fi and Windows 10 are not tested yet.
- Guest Wi-Fi, VPNs and router client isolation can block the connection.
- Up to 6 listeners at once.
- The connection is not encrypted. Anyone on your network who has the phone link can listen. Click **New link** to replace it.
- The app contacts GitHub to check for updates.

## Verify your download

In PowerShell, from the folder that holds the file:

```powershell
Get-FileHash .\PocketSpeaker-Setup.exe -Algorithm SHA256
```

Expected for 1.0.2:

```
bec3bd80f1a8c74bb157c16f9c192a1768c18ad94099012440b1e2cd950418a7
```

If it doesn't match, don't run the file. A match shows your file is the same as the one this hash was taken from. It doesn't show who made it or that it's safe.

## Support

[Open an issue](https://github.com/umerraza28/pocket-speaker-releases/issues). Issues are public. **Don't post your phone link, QR code or IP address.** Include your app version, Windows version, phone, browser, mode and the exact message you see.

This repository holds the installers. Pocket Speaker is free to use, but its source code is private.

