# Website release checks

Before publishing any page changes:

1. Read the current index and app; preserve unrelated changes and existing articles.
2. Serve the candidate checkout locally: `python -m http.server 8080`.
3. Run `BASE_URL=http://127.0.0.1:8080 python 6-site-health.py`.
4. Review the JSON report and desktop/mobile screenshots. Check every changed page in actual pixels. A successful HTTP response is not proof of a working widget.
5. Do not publish a new missing image, missing page, missing sentiment market or empty chart. Existing broken external images are recorded in `known-image-findings.json` and remain visible as failures, not silently waived. Do not change old article content without permission.
6. After publication, run the same checks against the live site and inspect changed pages in pixels before saying done.

The daily workflow uses standard Ubuntu runners in a public repository, with no paid service, no artifact upload/storage or account login. It writes failure details to the workflow summary/log. Its scheduled start is best effort, not an exact delivery guarantee. A separate daily review checks the result and reports actionable failures. No automated check can guarantee there will never be a future third-party outage.

The pull-request workflow reports a check. It is not a branch-protection requirement, and direct main commits are not mechanically blocked. The release checklist is mandatory for our publishing workflow; enforcing it for all contributors would require repository branch/deployment settings.

## Workflow da tat

- 18/12/2026: workflow "Refresh US stock candle cache" (.github/workflows/us-cache.yml) da tat lich chay, chi con chay tay. Ly do: phan nen co phieu My chua bat tren website, khong trang nao doc data/us-candles.json hay data/us-list.json, trong khi workflow chay moi 3 gio va that bai lien tuc tu 22:56 ngay 17/12/2026 vi nguon danh sach Nasdaq khong tra du lieu. Khi lam phan do that su thi phai chon nguon danh sach moi, roi moi bat lai lich. Ghi chu day du nam trong dau file us-cache.yml.
- 18/12/2026: workflow "Site health desktop and mobile" bao loi luc 09:06 nhung chay lai bang Chrome that thi qua het. Neu gap lai loi tai nguyen ngoai, chay lai mot lan truoc khi bao cho Hoang; neu van qua thi chi ghi mot dong vao log la loi tam.
