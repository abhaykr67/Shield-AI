# ShieldAI privacy policy

Last updated: 29 December 2026

ShieldAI is a Chrome extension that warns you about phishing links, scam messages and fake senders. To do that, it has to look at the pages and messages you open. This page explains what it looks at, what it keeps, and what leaves your device.

**In short**

- ShieldAI stays off until you agree on the welcome page that opens when you install it.
- ShieldAI checks everything on your device. The developer has no server and never receives your data.
- There are no ads, no analytics and no tracking. Your data is never sold.
- Three optional checks send links to other services. They are off until you turn them on.

## What ShieldAI looks at

| What | Why | Where it is checked |
|---|---|---|
| The address of each page you visit and the links on it | To find phishing pages and links | On your device |
| Emails you open in Gmail and Outlook on the web: sender, subject, text, links and images | To find scam emails and fake senders | On your device |
| Messages you receive in WhatsApp Web chats you open: text, links, file names and images, and whether the sender is a saved contact | To find scam messages | On your device |
| Images on pages | To find scam text and dangerous QR codes | On your device |
| Text you paste into a page | To check it if it is a link; other text is ignored | On your device |
| Links and messages you paste into the ShieldAI popup | To check them for you | On your device |
| Your browsing history of the last 30 days | Only when you click "Check my history" and allow it in Chrome. Each address is compared with the list of known phishing links. | On your device |

ShieldAI notices when you click on a password field so that it can warn you on a dangerous page. It does not read what you type.

You can turn off Gmail, Outlook, WhatsApp Web, image reading, paste checks and password warnings separately in Settings.

## What ShieldAI keeps

| What | Where | How long |
|---|---|---|
| Past warnings: the full link, its risk score, the reasons and the time | In this browser only | Until you click "Clear history" in Settings or uninstall ShieldAI |
| Whether you agreed on the welcome page, and when | In this browser only | Until you uninstall ShieldAI |
| Your settings, including trusted sites and any API keys you enter | In Chrome's synced storage. If Chrome sync is on, Google copies them to your other devices. | Until you change them or uninstall ShieldAI |
| Addresses of dangerous sites to block, only in aggressive mode | In this browser only | Until you leave aggressive mode or uninstall ShieldAI |
| Blocked sites you chose to open anyway | In this browser only | Until you close the browser |
| The latest list of known phishing links, in coded form | In this browser only | Replaced at each update |

ShieldAI does not keep the text of your emails or messages, your images, or your browsing history. If you export your warnings or a report, the file stays wherever you save it.

## What leaves your device

**Once you have agreed**

- **Phishing lists.** When you agree and every six hours after that, ShieldAI downloads public lists of phishing links from [OpenPhish](https://openphish.com/) and [GitHub](https://github.com/mitchellkrogza/Phishing.Database). These requests contain nothing about you or your browsing. As with any download, those services can see your IP address.
- **Images.** To read an image, ShieldAI loads it from the same address the page uses, without your cookies. It usually comes from the browser's cache. If not, the site hosting the image gets a second request for it.

**Only if you turn it on in Settings**

| Setting | What is sent | Who receives it |
|---|---|---|
| Open short links in the background | A request to the short link, without your cookies | The short link service, and the site the link leads to |
| VirusTotal | Links, and your own API key | VirusTotal ([privacy policy](https://docs.virustotal.com/docs/privacy-policy)) |
| Google Safe Browsing | Links, your own API key, and the ShieldAI version | Google ([privacy policy](https://policies.google.com/privacy)) |

With VirusTotal or Google Safe Browsing on, the links sent include the pages you visit and the links ShieldAI finds in pages, emails, messages and QR codes. Some links contain personal details, such as a password reset code, so turn these on only if you are comfortable with that. Links on your trusted sites are not sent. Text and images are never sent.

"Privacy mode" in Settings turns off all three at once.

Requests to VirusTotal, Google, OpenPhish and GitHub are encrypted. Images and short links are loaded from the address they already have, which may not be encrypted if it starts with `http://`.

## Who can see your data

The developer cannot see any of it. Your data goes only to the services listed above, and only in the cases described. It is not used for advertising, for credit or lending decisions, or for anything other than warning you about scams.

The use of information received from Google APIs will adhere to the [Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/limited-use), including the Limited Use requirements.

## Your choices

- **Say no:** choose "Not now" on the welcome page. ShieldAI then reads nothing and downloads nothing.
- **See your data:** open the History tab in the popup, or export it there.
- **Delete your data:** click "Clear history" in Settings, and empty the trusted sites and API key boxes.
- **Remove everything:** uninstalling ShieldAI deletes what it stored in that browser.

## Changes

If ShieldAI starts to handle data in a new way, this page will be updated, and the extension will stay off until you have seen the change and agreed to it.

## Contact

Questions or concerns: [open an issue on GitHub](https://github.com/abhaykr67/Shield-AI/issues). Issues are public, so please leave out personal details. The [source code](https://github.com/abhaykr67/Shield-AI) is public too, so anyone can check what this page says.
