<div align="center">

# Sticklance

**Your work. Your scope. Your worth.**

Free, local-first workspace for freelancers — by [Stickbyte](https://stickbyte.com/).

**[Quick start](#run) · [Workflow](#workflow) · [Support](#support)**

</div>

![Sticklance launch artwork showing illustrative sample features](screenshots/cover.jpg)

*Promotional artwork; actual product screenshots below.*

![Prior v0.1.0 dashboard showing clearly labeled fictional example data](screenshots/dashboard-sample.jpg)

> **v0.1.0 public preview · Free to use.** AI-assisted original software. Feedback welcome; see QA and current limitations.

Sticklance is designed for independent freelancers who need to record what was agreed, track extra requests, understand unbilled effort, and prepare clear client messages and invoices without a heavyweight account system.

## Run
Extract and serve this folder locally. If you have Python 3, run:
```sh
python -m http.server 8080 --bind 127.0.0.1
```
Open http://127.0.0.1:8080 in a recent desktop browser. (On some systems use `python3` instead.) The app requires no packages, account, backend, API key or subscription. Directly opening index.html may also work, but file-origin storage/clipboard differs by browser; use the local server for consistent storage.
A static GitHub Pages or equivalent deployment is possible. This repository is a public preview, not a hosted multi-user SaaS.

## Workflow
1. Overview — the workspace pulse counts open projects, clients, draft/quoted requests and project deadlines for the next seven days (plus overdue projects). No currency amounts are combined. A sample-only workspace is marked fictional; when real records exist the pulse excludes samples. Below is the selected project dashboard.
2. Clients — save and search contacts, company, email or phone, private notes and related projects. Create a project from a client record.
3. Pipeline — lead → proposal → active → review → completed; drag a card’s grip between lanes on a compatible desktop, or move it using the accessible stage menu (keyboard, touch and drag fallback). Each project has its own currency and scope. No currency conversions.
4. Agreed scope — original fee, planned hours, logged baseline hours, revision limit/used, deadline, included deliverables, exclusions, private project notes.
5. Change requests — record requests and manually classify included/outside/unclear. Estimate time, price against your rate snapshot, track actual hours and quote decisions. Mark approved only with a written approval reference. Generate a reviewable client message; nothing is sent.
6. Scope Shock — a live forecast of projected fee/hour before an extra request, if it is free, and if its quote is agreed. Based on original estimate plus other approved estimates. This is a scenario, not earned income or profit.
7. Calendar — deadlines, follow-ups, due dates for manually issued invoices, month navigation and agenda. Mark a follow-up done. No automatic notifications or Google/Outlook sync.
8. Invoices — create an editable, itemized draft, optionally prefilling the original project fee and approved extra requests. Confirm that you have not invoiced those amounts before. Preview, download standalone escaped HTML, or use the browser Print / Save PDF action. Draft/issued/paid are manual recordkeeping only. No payments, tax calculation, legal contract verification, or automatic invoice sending.
9. Export / restore — request CSV and full JSON workspace backup. A restore validates content and prompts before replacement. Delete actions require confirmation.

### Scope Shock — see the impact before agreeing

![Actual Scope Shock calculator, fictional example](screenshots/scope-shock-sample.jpg)

The example shows a $60/hour planned rate falling to $49.66/hour if a five-hour change is free. A $300 agreed quote restores the forecast to $60/hour. These are illustrative forecasts, not realized earnings.

### Invoice preview

![Actual invoice preview with fictional sample data](screenshots/invoice-sample.jpg)

## Privacy
Local browser storage is best effort and can be cleared by browser settings, private mode or changing the app's origin. Back up regularly. There is no server-side sync, account authentication, multi-user sharing, or live client portal. Only one freelancer's local workspace per browser profile/origin. Keep data and exports private. Do not upload client records to a public repo.
The application uses no external scripts, fonts, analytics or external network connections.

## Numbers
Money is represented in integer minor units (USD/INR/EUR/GBP/CAD/AUD all 2-decimal in this version). Hours are converted to nearest whole minute; use up to 2 decimal places. Estimates and recorded approvals are not revenue received. "Unbilled extra effort" values logged outside-scope minutes at the saved rate snapshot when not approved; it is a potential effort value, not an invoice. Logged baseline hours should exclude hours separately entered in requests. Browser PDF printing and local backup should be verified on your own device.

## Design references
Original interface. Research inspiration: [Lumen](https://www.behance.net/gallery/248276813/Lumen-SaaS-Dashboard-Design), [FlowTrack](https://www.behance.net/gallery/246793993/FlowTrack-SaaS-Dashboard-UIUX-Design), [Dribbble project dashboard](https://dribbble.com/shots/26242432-Project-Management-Dashboard-Design), [Linear UI refresh](https://linear.app/changelog/2026-03-12-ui-refresh). No copied UI templates or third-party visual assets. Native CSS Grid, dialogs, accessible form labels, reduced-motion support and modern browser JavaScript.

## QA
```
node --test tests/core.test.js
node tests/workflow.test.js
node tests/refinement.test.js
```
31 core tests and both simulated DOM workflow suites pass. The latest workspace pulse, client search and drag/drop fallback are covered by model/DOM tests; rendered desktop Chrome also verified the workspace counts, client search and reset, stage menu, native drag-and-drop and return to the overview after reload. The prior v0.1.0 Chrome desktop browser tested: sample dashboard, adding fictional client and private note, linking project and adding notes, pipeline stage move, creating local calendar follow-up, project deadline, live forecast and quote, absence-of-approval refusal, save with recorded approval, status filter, approved recap, scope view, invoice prefill and rendered invoice preview, local reload persistence. Additional responsive CSS is implemented; physical mobile viewport, browser print-to-PDF, and actual browser downloads/restore are not independently verified in this pass (model/export and simulated workflow checks pass).
See source in core.js, app.js and workspace.js. No hosted web app, Instagram post or invoice has been published/sent. AI-assisted development; trademark clearance and real-user validation remain pending.

## Support
- Built by [Arshad (@infoarshad)](https://github.com/infoarshad) and Stickbyte, with AI-assisted development.
- Instagram: [@infoarshad](https://www.instagram.com/infoarshad/)
- Website: [stickbyte.com](https://stickbyte.com/)
- Bugs and feature ideas: [GitHub Issues](https://github.com/infoarshad/sticklance/issues). Please do not attach private client data.
