# Chrome Web Store listing

Text for the Developer Dashboard, field by field. Keep it in step with [PRIVACY.md](../PRIVACY.md): the store compares the two.

## Store listing tab

**Title and summary** come from `manifest.json`:

> ShieldAI — Social Attack Defence

> Warns about phishing links, scam messages and fake senders. Scanning runs on your device.

**Category:** Privacy & Security

**Language:** English

**Description** (plain text; the store does not show formatting)

```text
ShieldAI warns you about phishing links, scam messages and fake senders before you click, pay or share a code.

It checks the pages you visit, the emails you open in Gmail and Outlook on the web, and the messages you receive in WhatsApp Web. When something looks wrong, it tells you what it found, shows you the words that gave it away, and says what to do next.

WHAT IT CATCHES
• Phishing pages and links, including lookalike addresses such as paypa1.com
• Fake senders, such as an email that says it is from your bank but is not
• Requests for your OTP, PIN, password or card details
• "Digital arrest", KYC, UPI refund and electricity bill scams
• Fake job, loan, lottery and investment offers
• App files (.apk) sent as e-challans, invitations or bank updates
• Websites that pretend to be Indian government sites
• Scam text and dangerous QR codes inside images

Messages are checked in English, Hindi and Hinglish. Text inside images is read in English.

HOW IT WARNS YOU
• A note above the email or under the message, with the reasons
• A warning on dangerous pages, and again before you type a password
• An outline around suspicious links, with an explanation when you point at them
• Aggressive mode, if you want dangerous pages blocked completely

You can also paste any SMS, message or link into the popup to check it.

If a warning is wrong, open the popup and click "Trust this site".

YOUR PRIVACY
To warn you, ShieldAI has to read the pages, emails and messages you open. It shows you what it reads and stays off until you agree. Checking happens on your device. There is no ShieldAI server, no account, no ads and no tracking, and the developer never sees your data.

Three extra checks can send links to other services: VirusTotal, Google Safe Browsing, and opening short links to see where they lead. They are off until you turn them on. VirusTotal and Google Safe Browsing need your own API key.

ShieldAI keeps a list of past warnings in your browser so that you can look back at them. You can delete it at any time.

GOOD TO KNOW
No tool catches every scam, and ShieldAI can sometimes warn about something harmless. "No warning signs" does not mean that a page or message is safe. If someone asks for money or a code, check with them another way first.

If you lost money to a scam in India, call 1930 or visit cybercrime.gov.in right away.

ShieldAI is an independent project. It is not connected to Google, Microsoft, WhatsApp or any bank or government office. The source code is public.
```

**Homepage URL:** https://github.com/abhaykr67/Shield-AI

**Support URL:** https://github.com/abhaykr67/Shield-AI/issues

**Mature content:** No

**Store icon:** `public/icons/icon128.png`

**Screenshots** (1280×800, in `docs/store/`, upload in this order). They show the real extension on made-up example pages.

1. `1-chat-scam.png`: a scam message explained in a chat
2. `2-fake-email.png`: a fake sender explained in an email
3. `3-phishing-page.png`: a warning on a phishing page
4. `4-check-a-message.png`: checking a pasted message in the popup
5. `5-blocked-page.png`: a page blocked in aggressive mode

## Privacy practices tab

**Single purpose**

```text
ShieldAI warns users about phishing and scams on the pages they visit and in the emails and messages they open.
```

**Permission justifications**

`storage`

```text
Saves the user's settings, such as trusted sites and which checks are on, and the latest list of known phishing links.
```

`declarativeNetRequest`

```text
In aggressive mode, which the user turns on, redirects pages that ShieldAI rated dangerous to its own warning page. The user can go back or continue from there.
```

`alarms`

```text
Refreshes the list of known phishing links every six hours.
```

`offscreen`

```text
Reads text (OCR) and QR codes in images to find scams. This needs a web worker and WebAssembly, which a service worker cannot run. All code and language data are inside the extension.
```

`history` (optional)

```text
Requested only when the user clicks "Check my history". Compares the addresses visited in the last 30 days with the list of known phishing links, on the device, and shows how many match. History is not stored or sent.
```

Host permissions (all `http` and `https` sites)

```text
Phishing can be on any website, so ShieldAI must check the address and links of every page the user opens. It also reads opened emails in Gmail and Outlook on the web and received messages in WhatsApp Web, and loads images from any site to find scam text and QR codes in them. A fixed list of sites would miss new phishing sites, which is the main thing users need protection from.
```

**Remote code:** No, I am not using remote code.

```text
All scripts, WebAssembly and models are in the package. The extension downloads only lists of phishing links, which are used as data and never run.
```

**Data usage**

Tick these. Google counts data as handled even when it stays on the device, and links do leave it when the user turns on an online check.

| Tick | Because ShieldAI |
|---|---|
| Web history | Checks the addresses of visited pages and keeps the ones it warned about |
| Website content | Reads links, text and images on pages |
| Personal communications | Reads opened emails and received WhatsApp messages |
| Authentication information | Stores the API keys that the user enters |

Leave the other types unticked. Then tick all three statements: data is not sold, not used for unrelated purposes, and not used for credit or lending. All three are true.

**Privacy policy URL:** https://github.com/abhaykr67/Shield-AI/blob/main/PRIVACY.md

## Notes for the reviewer

```text
No account is needed. A welcome page opens after installation: click "Agree and turn on". ShieldAI does nothing before that.

To see a warning, open the ShieldAI popup, choose "Check" and paste:
Aapka SBI account aaj band ho jayega. Turant OTP share karo.

To see link checking, paste: http://sbi-kyc-update.xyz/login
```

## Before you submit

- [x] The extension shows what it reads and asks the user to agree when first installed (`welcome.html`). The store requires this inside the extension; the description and privacy policy do not count.
- [ ] Issues are turned on in the GitHub repository settings, so that the support and contact links work.
- [ ] `PRIVACY.md` is on the `main` branch, and its link opens without signing in.
- [x] There is a `LICENSE` file (MIT).
- [ ] Everyone in the group agrees to the MIT licence.
- [ ] Gmail, Outlook and WhatsApp Web have been tried with real accounts.
- [ ] `npm run package` was run after the last change.
