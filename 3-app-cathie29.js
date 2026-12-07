"use strict";

const CHANNEL_URL = "https://www.youtube.com/@WhenLamboVova";
const DAILY_VIEW_VIDEO = "https://youtu.be/lYPGX4-Kj48";

const SYMBOLS = [
  { id: "bitcoin", pair: "BTC/USD", name: "Bitcoin" },
  { id: "ethereum", pair: "ETH/USD", name: "Ethereum" },
  { id: "binancecoin", pair: "BNB/USD", name: "BNB" },
  { id: "solana", pair: "SOL/USD", name: "Solana" },
  { id: "ripple", pair: "XRP/USD", name: "XRP" },
  { id: "dogecoin", pair: "DOGE/USD", name: "Dogecoin" },
  { id: "cardano", pair: "ADA/USD", name: "Cardano" },
  { id: "avalanche-2", pair: "AVAX/USD", name: "Avalanche" },
  { id: "chainlink", pair: "LINK/USD", name: "Chainlink" },
  { id: "polkadot", pair: "DOT/USD", name: "Polkadot" },
  { id: "toncoin", pair: "TON/USD", name: "Toncoin" },
  { id: "pax-gold", pair: "PAXG/USD", name: "Vàng token hóa, tham khảo" },
];

const fmt = (n, d = 2) => n.toLocaleString("vi-VN", { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtPrice = (n) => n.toLocaleString("vi-VN", { maximumFractionDigits: n < 10 ? 4 : 2 });
const esc = (t) => String(t == null ? "" : t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/* ---------- Market data ---------- */
let tickers = []; // {id, price, changePct}
let tickerError = false;
let lastUpdate = null;

/* Cache: localStorage, stale allowed on error. live.json (written by a free
   scheduled fetcher on the host, when present) beats direct API calls. */
const TICKER_TTL = 90 * 1000;          // 90 giây
const CHART_TTL = 60 * 60 * 1000;      // 60 phút
let backoffUntil = 0;

function cacheGet(key, ttl) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const o = JSON.parse(raw);
    if (Date.now() - o.at < ttl) return o.data;
    return null;
  } catch (e) { return null; }
}
function cacheGetStale(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (e) { return null; }
}
function cacheSet(key, data) {
  try { localStorage.setItem(key, JSON.stringify({ at: Date.now(), data })); } catch (e) {}
}

async function fetchJSON(url) {
  const r = await fetch(url);
  if (r.status === 429) { backoffUntil = Date.now() + 5 * 60 * 1000; throw new Error("rate"); }
  if (!r.ok) throw new Error("http");
  return r.json();
}

let liveSnapshot = undefined; // undefined = chưa thử, null = không có, object = có
async function loadLive() {
  if (liveSnapshot !== undefined) return liveSnapshot;
  try {
    const r = await fetch("data/live.json");
    if (!r.ok) throw new Error("no live");
    liveSnapshot = await r.json();
  } catch (e) { liveSnapshot = null; }
  return liveSnapshot;
}

async function loadTickers() {
  const fresh = cacheGet("wlv_tickers", TICKER_TTL);
  if (fresh) {
    tickers = fresh; tickerError = false;
    lastUpdate = new Date(cacheGetStale("wlv_tickers").at);
  } else if (Date.now() < backoffUntil) {
    const stale = cacheGetStale("wlv_tickers");
    if (stale) { tickers = stale.data; tickerError = false; lastUpdate = new Date(stale.at); }
  } else {
    try {
      const live = await loadLive();
      let data = null;
      if (live && live.tickers && Date.now() - live.at < 45 * 60 * 1000) {
        data = live.tickers;
        lastUpdate = new Date(live.at);
      }
      if (!data) {
        const ids = SYMBOLS.map((s) => s.id).join(",");
        data = await fetchJSON(`https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=usd&include_24hr_change=true`);
        lastUpdate = new Date();
      }
      tickers = SYMBOLS.filter((s) => data[s.id]).map((s) => ({
        id: s.id, price: data[s.id].usd, changePct: data[s.id].usd_24h_change || 0,
      }));
      tickerError = false;
      cacheSet("wlv_tickers", tickers);
    } catch (e) {
      const stale = cacheGetStale("wlv_tickers");
      if (stale) { tickers = stale.data; tickerError = false; lastUpdate = new Date(stale.at); }
      else { tickers = []; tickerError = true; }
    }
  }
  renderTickerStrip();
  if(window.demoDashRefresh) window.demoDashRefresh();
  if (currentRoute === "home") renderHomeMarket();
  if ((currentRoute === "thi-truong" || currentRoute === "bang-gia")) renderMarketTable();
}


/* ---------- Tin nóng tự động (RSS tổng hợp, workflow cập nhật 30 phút/lần) ---------- */
const ORIGINAL_COMMENTARIES_28 = [{"id": "bitcoin-qua-ban-ky-luc-bat-7-phan-tram-2026-12-07", "title": "Bitcoin quá bán kỷ lục, bật 7% trong một ngày. Nỗi sợ lên đỉnh, nhưng đó có phải là đáy?", "summary": "Ngày 5/12, Bitcoin chạm khoảng 40.900 USD và chỉ báo RSI xuống mức thấp nhất từng ghi nhận. Hôm sau giá bật 7%, nhưng các nhà phân tích vẫn nói giao dịch sẽ giằng co.", "imageAlt": "Minh họa đồng xu vàng nằm ở đáy hẻm núi băng lạnh sau cú rơi dài, ánh bình minh ấm hé phía sau, nến đỏ rơi dọc vách đá và vài nến xanh bắt đầu mọc lên", "category": "Nhận định", "body": "<p>Có một cảm giác lạ khi mọi thứ đã đỏ đến mức không thể đỏ hơn: người thì muốn mua vì \"rẻ rồi\", người thì sợ hơn vì \"còn rẻ nữa\".</p><p>Theo CNBC (bài của Shikhar Gupta), Bitcoin chạm đáy khoảng 40.900 USD vào thứ Bảy 5/12, mức yếu nhất trong gần ba năm, sau khi mất hơn một phần tư giá trị so với giá đóng cửa hôm thứ Ba. Ngày hôm đó giá đóng cửa thấp hơn hơn 9%. Sang Chủ nhật 6/12, Bitcoin bật khoảng 7%, và sáng thứ Hai 7/12 giao dịch quanh 46.251 USD.</p><p>Ông Matthew Maley, chiến lược gia thị trường trưởng của Miller Tabak, viết trong báo cáo rằng chỉ báo RSI ngày của Bitcoin tụt xuống dưới 14, mức quá bán thấp nhất từng ghi nhận. RSI là thước đo tốc độ và biên độ của các nhịp giá gần đây trên thang từ 0 đến 100, càng thấp nghĩa là giá bị bán quá nhanh. Ông Jonathan Krinsky của BTIG nói đáy 40.875 USD cho thấy lực bán đã kiệt, và kỳ vọng giá \"lấp đầy\" dần về hướng 60.000 USD, dù xu hướng lớn vẫn còn xấu.</p><p>Nguyên nhân chính, theo CNBC: Cơ quan An ninh Quốc gia Mỹ (NSA) khuyến cáo chuyển sang mật mã chống máy tính lượng tử nhanh hơn, kèm tin đồn về đột phá AI mà các nhà nghiên cứu OpenAI sau đó bác bỏ. CNBC ghi hơn 4,5 tỷ USD vị thế đòn bẩy bị thanh lý. Con số này khác với 3,65 tỷ USD mà FXStreet dẫn từ CoinGlass trong bài chúng tôi viết ngày 5/12, nhiều khả năng vì khung thời gian khác nhau. Đó là suy đoán của tôi. Thứ Bảy, Anthropic và OpenAI ra tuyên bố chung hiếm thấy, xác nhận các mô hình chưa phát hành của họ đã tìm ra điểm yếu toán học trong mật mã internet cũ, nhưng nói không có mối đe dọa tức thời với công chúng và không ảnh hưởng đến chuẩn mật mã hậu lượng tử của NIST. Hai công ty cũng nói sẽ đẩy nhanh việc chuyển đổi nội bộ sang mật mã mới vào nửa đầu năm 2027.</p><p>Điểm cần đọc kỹ là phần \"nhưng\". Ông Geoffrey Kendrick của Standard Chartered cắt mục tiêu cuối năm 2026 của Bitcoin 40%, xuống 60.000 USD, theo CNBC. Ông ước tính khoảng 2 triệu Bitcoin nằm trong các địa chỉ kiểu cũ, tự lưu ký, không thể bị buộc chuyển đổi do mạng phân quyền, tạo ra một lực cản kéo dài hai đến ba năm. CNBC cũng ghi các nhà phân tích nói giao dịch sẽ còn giằng co.</p><h2>Nhận định</h2><p>Tôi không biết giá sẽ đi đâu tiếp, và chỉ báo quá bán không phải lời hứa sẽ có đáy. Nó chỉ nói rằng nỗi sợ đã lên đỉnh. Và đây là chỗ khó nhất: khi nỗi sợ lớn nhất, cái miệng nói \"đừng bao giờ bán đáy\" và cái tay run lên là hai người khác nhau. Sau cú bật 7%, lòng tham lại gõ cửa: \"lỡ chuyến rồi\". Quản trị vốn là chén thánh duy nhất, nên tôi chỉ nhớ một câu: volume vào lệnh phải đủ nhỏ để dù đáy không phải đáy, tôi vẫn còn ở lại trên bàn. Đây là góc nhìn giáo dục của kênh, không phải lời khuyên mua hay bán.</p><section class=\"source\"><h3>Tham khảo</h3><p>Nhận định do When Lambo Vova tự viết dựa trên sự kiện và con số công khai. Không phải khuyến nghị mua bán hay dữ liệu giá hiện tại. Tham khảo các nguồn dưới đây, không viết lại bài của nguồn.</p><p><a href=\"https://www.cnbc.com/2026/12/07/bitcoin-rebounds-ai-encryption.html\" target=\"_blank\" rel=\"noopener\">CNBC: Bitcoin rebounds past $46,000 as AI labs calm encryption panic, but choppy trading ahead, của Shikhar Gupta, 6 và 7/12/2026 (giá, RSI dưới 14, tuyên bố của Anthropic và OpenAI, dự báo của Standard Chartered, BTIG, Miller Tabak)</a></p><p><a href=\"https://www.fxstreet.com/cryptocurrencies/news/bitcoin-drops-to-45k-as-openai-rumor-sparks-36b-liquidations-202612050111\" target=\"_blank\" rel=\"noopener\">FXStreet: Bitcoin drops to $45K as OpenAI rumor sparks $3.6B liquidations, 5/12/2026 (so sánh số thanh lý)</a></p></section>", "source": "When Lambo Vova tự viết", "link": "", "note": "", "at": 1796612340000, "originalCommentary": true, "captext": "Hình ảnh minh họa", "image": "1-wlv39-btc.jpg"}, {"id": "yen-160-thanh-kiem-treo-do-la-cao-nhat-nam-2026-12-07", "title": "Yên đứng ở 160 như thanh kiếm treo sợi chỉ. Cả thị trường cùng nhìn một con số, ai sẽ chớp mắt trước?", "summary": "Ngày 7/12, yên quanh 160,75 trên một đô la, mức mà nhiều người coi là ngưỡng Nhật có thể can thiệp. Đô la gần cao nhất năm, và tuần này có bảy ngân hàng trung ương họp.", "imageAlt": "Minh họa thanh kiếm treo bằng một sợi chỉ mảnh trên đồng xu vàng đặt trên bàn gỗ tối, bóng nến đỏ và xanh trên tường và đường chân trời thành phố ngoài cửa sổ", "category": "Nhận định", "body": "<p>Có những con số giống như một thanh kiếm treo bằng sợi chỉ: chưa rơi, nhưng ai nhìn vào cũng thấy căng.</p><p>Với đồng yên, con số đó là 160. Theo Reuters ngày 7/12, đồng yên đứng quanh 160,75 yên đổi một đô la, và rủi ro can thiệp của Nhật là thứ đang giữ đô la khỏi tăng thêm so với yên. CNBC ngày 4/12 ghi mức 160 là ngưỡng được nhiều người coi là có thể kích hoạt can thiệp của Tokyo, và nói Bộ trưởng Tài chính Nhật Satsuki Katayama cùng Bộ trưởng Tài chính Mỹ Scott Bessent đã đồng ý duy trì phối hợp chặt chẽ và cảnh giác với thị trường ngoại hối.</p><p>Đô la đang đứng cao. Theo Reuters, đô la gần mức cao nhất năm. Euro ngày 4/12 xuống dưới 1,08 USD, thấp nhất trong 20 tháng, rồi nằm quanh 1,0824. Bảng Anh chạm đáy 20 tháng ở 1,2918 USD. Đô la Úc xuống 0,6554, thấp nhất một năm. Đô la New Zealand chạm 0,5361, thấp nhất trong 17 năm. CNBC ghi chỉ số đô la có chuỗi sáu tuần tăng liên tiếp, dài nhất gần hai năm, và đô la tăng gần 7% từ đầu năm.</p><p>Tuần này lại có cuộc họp chính sách của các ngân hàng trung ương ở Úc, Mỹ, Canada, New Zealand, Thụy Sĩ, Brazil và Thổ Nhĩ Kỳ, theo Reuters. Bà Jane Foley, trưởng bộ phận chiến lược ngoại hối của Rabobank, nói dữ liệu Mỹ gần đây cho thấy nền tăng trưởng và lạm phát vững, củng cố kỳ vọng thắt chặt của Fed. Bà cũng nói có rủi ro nếu cơn sốt AI chậm lại và kéo tăng trưởng Mỹ xuống, nhưng châu Âu cũng có điểm yếu riêng nên khó để đô la rơi nhiều. Rabobank dự báo euro quanh 1,08 USD trong ba tháng.</p><h2>Nhận định</h2><p>Tôi không biết Nhật có can thiệp hay không, và không ai nói trước được. Thứ tôi nhìn thấy là nỗi đau của người cầm ngoại tệ hay người vay bằng yên: tin rằng tỷ giá \"chỉ đi một chiều\" rồi bị một quyết định của chính phủ lật ngược. Khi cả thị trường cùng nhìn một con số, một mức giá như 160 trở thành chỗ mọi người chờ đợi, và những chỗ như vậy thường rung rất mạnh. Quản trị vốn là chén thánh duy nhất, nên với tôi câu hỏi không phải yên sẽ về đâu, mà là volume vào lệnh của mình có sống nổi nếu một cú đảo chiều xuất hiện. Đây là góc nhìn giáo dục của kênh, không phải khuyến nghị đầu tư.</p><section class=\"source\"><h3>Tham khảo</h3><p>Nhận định do When Lambo Vova tự viết dựa trên sự kiện và con số công khai. Không phải khuyến nghị mua bán hay dữ liệu giá hiện tại. Tham khảo các nguồn dưới đây, không viết lại bài của nguồn.</p><p><a href=\"https://finance.yahoo.com/markets/currencies/articles/dollar-stands-tall-traders-turn-010557244.html\" target=\"_blank\" rel=\"noopener\">Reuters (đăng trên Yahoo Finance): Dollar stands tall as traders turn to the Fed, của Tom Westbrook, 7/12/2026 (yên 160,75, euro, bảng Anh, đô la Úc và New Zealand, lịch họp ngân hàng trung ương, lời bà Jane Foley)</a></p><p><a href=\"https://www.cnbc.com/2026/12/04/dollar-heads-for-sixth-weekly-gain-as-bets-on-fed-tightening-grow.html\" target=\"_blank\" rel=\"noopener\">CNBC: Dollar drops after jobs report but still up for the week, 4/12/2026 (ngưỡng 160 yên, bà Satsuki Katayama và ông Scott Bessent, chuỗi sáu tuần tăng, đô la tăng gần 7% từ đầu năm)</a></p></section>", "source": "When Lambo Vova tự viết", "link": "", "note": "", "at": 1796612280000, "originalCommentary": true, "captext": "Hình ảnh minh họa", "image": "2-wlv39-yen.jpg"}, {"id": "vn-index-tuan-moi-du-bao-gan-nhau-1630-1700-2026-12-07", "title": "Bốn công ty chứng khoán, bốn dự báo gần như trùng nhau cho VN-Index tuần này. Khi cả phòng đều đồng ý, ai sẽ bị bất ngờ?", "summary": "Tuần 7 đến 11/12, các công ty chứng khoán dự báo VN-Index loanh quanh 1.630 đến 1.700 điểm. Nhưng chính họ cũng nói thanh khoản thấp và chưa đủ cơ sở xác nhận đáy.", "imageAlt": "Minh họa ngã ba đường trong sương đêm với ba biển chỉ đường gỗ cùng hướng về những cây nến xanh phát sáng phía xa nhưng con đường bị sương che", "category": "Nhận định", "body": "<p>Khi ai cũng nói gần như giống nhau, mình hay thấy yên tâm. Nhưng thị trường chưa bao giờ trả tiền cho sự yên tâm.</p><p>Theo Tuổi Trẻ (bài của Nhật Quang, 7/12), VN-Index kết thúc tuần 30/11 đến 4/12 ở 1.659,55 điểm, tăng 5,65 điểm, tương đương 0,34%. Bước sang tuần 7 đến 11/12, các công ty chứng khoán đưa ra dự báo rất gần nhau. Ông Trương Công Hoàng Duy của Yuanta Việt Nam kỳ vọng chỉ số đi trong vùng 1.650 đến 1.690 điểm. VCBS cho rằng chỉ số có thể hồi về vùng 1.670 đến 1.680 điểm và sẽ có nhịp rung lắc. OCBS nói có cơ hội lên vùng 1.680 đến 1.700 điểm nếu dòng tiền cải thiện, ngược lại có thể quay lại hỗ trợ 1.630 đến 1.650 điểm.</p><p>VOV (7/12) dẫn ASEANSC cũng kỳ vọng kiểm định vùng 1.680 đến 1.700 điểm, với hỗ trợ quan trọng ở 1.630 đến 1.640 điểm. Tôi để ý một điều: bốn dự báo, bốn vùng khác nhau vài chục điểm, nhưng đều xoay quanh khoảng 1.630 đến 1.700. Đó là nhận xét của tôi, không phải của các công ty chứng khoán.</p><p>Điều đáng đọc hơn là điều kiện đi kèm. Ông Duy nói ba yếu tố đang ảnh hưởng đà hồi phục: thanh khoản thấp, áp lực tăng lãi suất huy động cuối năm và khối ngoại tiếp tục bán ròng ở các cổ phiếu vốn hóa lớn. Ông nói vùng 1.600 điểm là vùng cân bằng nhưng chưa đủ cơ sở khẳng định VN-Index đã tạo đáy, và đà hồi phục cần lan ra nhiều cổ phiếu thay vì chỉ vài mã. Ông cũng lưu ý nhà đầu tư cần quan tâm hơn đến thanh khoản hệ thống ngân hàng và mặt bằng lãi suất trong nước. Cuộc họp của Fed diễn ra ngày 8 và 9/12. ASEANSC nhắc thêm tỷ giá và tiến triển đàm phán thương mại Việt Mỹ là các biến số của tuần.</p><p>Hai nguồn lệch nhau một chi tiết nhỏ: Tuổi Trẻ ghi tuần tăng 5,65 điểm, VOV ghi 5,55 điểm. Bài này dùng số của Tuổi Trẻ, khớp với con số 5,65 mà Thời báo Ngân hàng ghi trong bài chúng tôi dẫn hôm 6/12.</p><h2>Nhận định</h2><p>Tôi không biết VN-Index tuần này sẽ chạm 1.700 hay quay lại 1.630, và tôi không đứng về phía dự báo nào. Điều tôi thấy là khi các dự báo đều gần nhau, lòng tham dễ nghĩ \"chắc sẽ lên\", còn nỗi sợ nghĩ \"chắc sẽ về\". Cả hai đều là kỳ vọng, chưa phải kế hoạch. Quản trị vốn là chén thánh duy nhất, nên thay vì chọn một vùng điểm để tin, tôi hỏi mình: nếu thị trường đi ra ngoài tất cả các vùng đó, volume vào lệnh của tôi có còn nằm trong mức lỗ tối đa đã chọn trước không? Đây là góc nhìn giáo dục của kênh, không phải khuyến nghị đầu tư.</p><section class=\"source\"><h3>Tham khảo</h3><p>Nhận định do When Lambo Vova tự viết dựa trên sự kiện và con số công khai. Không phải khuyến nghị mua bán hay dữ liệu giá hiện tại. Tham khảo các nguồn dưới đây, không viết lại bài của nguồn.</p><p><a href=\"https://tuoitre.vn/chung-khoan-tuan-moi-fed-sap-quyet-dinh-lai-suat-vn-index-se-di-ve-dau-100261207071016815.htm\" target=\"_blank\" rel=\"noopener\">Tuổi Trẻ: Chứng khoán tuần mới, Fed sắp quyết định lãi suất, VN-Index sẽ đi về đâu?, của Nhật Quang, 7/12/2026 (VN-Index tuần, dự báo của Yuanta, VCBS, OCBS)</a></p><p><a href=\"http://vov.vn/thi-truong/nhan-dinh-chung-khoan-7-1112-vn-index-co-the-con-giang-co-khi-thanh-khoan-thap-post1355885.vov\" target=\"_blank\" rel=\"noopener\">VOV: Nhận định chứng khoán 7 đến 11/12, VN-Index có thể còn giằng co khi thanh khoản thấp, 7/12/2026 (dự báo của ASEANSC, các biến số của tuần)</a></p></section>", "source": "When Lambo Vova tự viết", "link": "", "note": "", "at": 1796612220000, "originalCommentary": true, "captext": "Hình ảnh minh họa", "image": "3-wlv39-vn-dubao.jpg"}, {"id": "nvidia-roi-8-phan-tram-kiem-soat-noi-bo-2026-12-06", "title": "Nvidia rơi 8% trong một phiên vì hai chữ \"kiểm soát\". Khi cổ phiếu \"không thể sai\" bị lộ điểm yếu", "summary": "Ngày 4/12, Nvidia báo trễ báo cáo quý và thừa nhận kiểm soát nội bộ có điểm yếu trọng yếu. Cổ phiếu giảm khoảng 8% trong phiên.", "imageAlt": "Minh họa tòa tháp vi mạch khổng lồ phát sáng giữa thành phố ban đêm bị nứt đôi bởi một vết nứt ánh sáng đỏ, những cây nến đỏ rơi như tia lửa, vài bóng người nhỏ ngước nhìn từ xa", "category": "Nhận định", "body": "<p>Có những cổ phiếu mà người ta tin đến mức quên luôn câu hỏi: lỡ nó sai thì sao?</p><p>Ngày 4/12, theo Reuters, Nvidia nộp hồ sơ cho Ủy ban Chứng khoán Mỹ (SEC) để báo rằng công ty sẽ trễ báo cáo 10-Q, tức báo cáo tài chính quý. Trong hồ sơ, công ty thừa nhận có \"điểm yếu trọng yếu\" trong kiểm soát nội bộ về báo cáo tài chính. Nói đơn giản, ban lãnh đạo cấp cao đã không làm gương đủ tốt. Reuters ghi công ty nói đội ngũ quản lý cấp cao \"không thiết lập đúng tinh thần làm gương từ trên xuống\" (tiếng Anh là \"tone at the top\") và không khai báo một số mối quan hệ theo quy định nội bộ.</p><p>Theo Reuters, cổ phiếu Nvidia giảm khoảng 8% trong phiên chính thức sau khi trang tin Semafor đưa tin công ty có khả năng trễ báo cáo. Axios ghi con số là 7,8%. Hồ sơ gửi SEC xuất hiện sau đó trong ngày. Cùng ngày 4/12, theo Investopedia, Nasdaq giảm 2,4%. Tôi chỉ đặt hai con số này cạnh nhau, không khẳng định cái nào gây ra cái nào.</p><p>Điều làm tôi chú ý nằm ở chi tiết nhỏ. Theo Axios, vài ngày trước đó, bà Colette Kress, giám đốc tài chính Nvidia, nói tại một hội nghị của UBS rằng công ty vẫn dự kiến nộp đúng hạn. Công ty cũng nói điểm yếu này không làm sai lệch các kết quả đã công bố trước đó, nhưng báo cáo của kiểm toán PwC về hiệu quả kiểm soát nội bộ tính đến 25/1 không còn nên được dựa vào. Nvidia dự kiến nộp báo cáo trong thời gian gia hạn năm ngày. Công ty cũng đang xem xét lại một số lô hàng thiết bị bị kiểm soát xuất khẩu đi Đài Loan. Còn ông Jensen Huang sẽ dự phiên điều trần kín tại Ủy ban Tình báo Hạ viện Mỹ vào ngày 10/12, theo Reuters.</p><h2>Nhận định</h2><p>Tôi không biết chuyện này sẽ kết thúc thế nào, và tôi không đánh giá đúng sai của ai. Điều tôi thấy rõ là nỗi đau của người nắm một cổ phiếu \"quá lớn để sai\". Khi niềm tin dày đến mức mình không còn nghĩ tới kịch bản xấu, một dòng chữ trong hồ sơ cũng đủ làm mình giật mình. Quản trị vốn là chén thánh duy nhất, nên tôi tự hỏi: nếu mã mình tin nhất rơi 8% trong một phiên, volume vào lệnh của mình có còn làm mình ngủ yên không? Đây là góc nhìn giáo dục của kênh, không phải lời khuyên mua hay bán.</p><section class=\"source\"><h3>Tham khảo</h3><p>Nhận định do When Lambo Vova tự viết dựa trên sự kiện và con số công khai. Không phải khuyến nghị mua bán hay dữ liệu giá hiện tại. Tham khảo các nguồn dưới đây, không viết lại bài của nguồn.</p><p><a href=\"https://www.streetinsider.com/Reuters/Nvidia+delays+10-Q%2C+admits+management+failings+as+scrutiny+over+Huang+mounts/27437927.html\" target=\"_blank\" rel=\"noopener\">Reuters (đăng lại trên StreetInsider): Nvidia delays 10-Q, admits management failings as scrutiny over Huang mounts, 4/12/2026 (hồ sơ SEC, cổ phiếu giảm khoảng 8%, báo cáo PwC, phiên điều trần 10/12)</a></p><p><a href=\"https://www.axios.com/2026/12/04/nvidia-jensen-huang-scandal-10q\" target=\"_blank\" rel=\"noopener\">Axios: Nvidia acknowledges \"material weaknesses in its internal control over financial reporting\", của Nathan Bomey, 4/12/2026 (nội dung hồ sơ, cổ phiếu giảm 7,8%, lời bà Colette Kress)</a></p><p><a href=\"https://www.investopedia.com/stock-market-today-dow-jones-s-and-p-500-nasdaq-12042026-12337012\" target=\"_blank\" rel=\"noopener\">Investopedia: Markets News, Dec. 4, 2026 (Nasdaq giảm 2,4%)</a></p></section>", "source": "When Lambo Vova tự viết", "link": "", "note": "", "at": 1796525940000, "originalCommentary": true, "captext": "Hình ảnh minh họa", "image": "1-wlv38-nvidia.jpg"}, {"id": "vang-roi-2-phan-tram-roi-hoi-lai-chot-tuan-tang-2026-12-06", "title": "Vàng rơi hơn 2% rồi hồi lại ngay trong một phiên. Bán ở đáy hay giữ qua cơn sóng, bạn đã nghĩ chưa?", "summary": "Ngày 4/12, vàng có lúc giảm hơn 2% rồi kéo ngược lên và chốt tuần tăng. Nhưng giá vẫn thấp hơn đỉnh tháng 1 gần 30%.", "imageAlt": "Minh họa thanh vàng nằm trên đầu một chiếc bập bênh bằng gỗ vắt qua vực tối, nến đỏ và xanh mờ ở phía sau, ánh sáng vàng ấm", "category": "Nhận định", "body": "<p>Có những phiên làm mình nghĩ: nếu bán ngay lúc hoảng thì sao, và nếu cầm thêm vài tiếng thì sao? Cả hai câu hỏi đều đau.</p><p>Ngày 4/12, theo Forbes Middle East, giá vàng có lúc giảm hơn 2% trong phiên rồi hồi lên, chạm mức cao nhất hơn hai tuần sau khi số việc làm Mỹ tháng 11 giảm 6.000, thấp hơn nhiều so với dự báo tăng khoảng 90.000. Bài này ghi vàng chốt tuần tăng 3,8%, lên 3.790 USD một ounce. Morningstar (số liệu Dow Jones) ghi hợp đồng vàng Comex giao tháng 12 tăng 3,21% trong tuần, lên 3.756,40 USD, và là tuần tăng thứ hai liên tiếp. Hai con số lệch nhau, nhiều khả năng vì một bên tính giá giao ngay còn bên kia tính hợp đồng tương lai. Đó là suy đoán của tôi.</p><p>Cũng theo Morningstar, giá Comex vẫn thấp hơn 29,37% so với đỉnh 5.318,40 USD ngày 29/1/2026, và tính từ đầu năm vẫn giảm 13,16%. Nghĩa là tuần xanh này chưa xóa được vết thương lớn của người đã mua gần đỉnh. CNBC ghi cùng ngày chỉ số đô la lên mức cao nhất trong 21 tháng, và có chuỗi sáu tuần tăng liên tiếp, dài nhất gần hai năm. Đô la mạnh thường làm vàng khó thở hơn, vì người mua nước ngoài phải trả đắt hơn.</p><p>Một nhà phân tích độc lập tên Tai Wong nói với Reuters, theo Forbes Middle East, rằng báo cáo việc làm yếu đã \"cứu kim loại quý\". Cũng bài này dẫn dữ liệu của Hội đồng Vàng Thế giới: các ngân hàng trung ương mua 321 tấn vàng trong quý 3 năm 2026, tăng 42% so với cùng kỳ, và các quỹ ETF vàng có dòng vốn vào 211 tấn. Cuộc họp của Fed diễn ra ngày 8 và 9/12. Theo Forbes Middle East dẫn Reuters, thị trường vẫn tính đầy đủ một lần tăng lãi suất 0,25 điểm phần trăm, nhưng số lần tăng dự kiến cho năm 2027 giảm từ ba xuống hai.</p><h2>Nhận định</h2><p>Tôi không biết vàng sẽ đi tiếp thế nào, và bài này không nói nên mua hay bán. Điều tôi thấy là cùng một phiên, nỗi sợ và lòng tham đổi chỗ cho nhau chỉ trong vài giờ. Ai bán lúc vàng giảm 2% sẽ thấy mình sai, ai mua đuổi lúc nó hồi lại cũng có thể thấy mình sai. Quản trị vốn là chén thánh duy nhất, nên thay vì đoán phiên, tôi chọn volume vào lệnh đủ nhỏ để một cú quét 2% không bắt mình phải quyết định trong hoảng loạn. Đây là góc nhìn giáo dục của kênh, không phải khuyến nghị đầu tư.</p><section class=\"source\"><h3>Tham khảo</h3><p>Nhận định do When Lambo Vova tự viết dựa trên sự kiện và con số công khai. Không phải khuyến nghị mua bán hay dữ liệu giá hiện tại. Tham khảo các nguồn dưới đây, không viết lại bài của nguồn.</p><p><a href=\"https://www.forbesmiddleeast.com/money/markets/gold-rebounds-from-early-slide-on-friday-to-lock-in-second-weekly-gain\" target=\"_blank\" rel=\"noopener\">Forbes Middle East: Gold Rebounds To Lock In Second Weekly Gain, của Mohamed Rashed Alkhalifa, 5/12/2026 (giá vàng, việc làm Mỹ, lời Tai Wong, dữ liệu Hội đồng Vàng Thế giới, kỳ vọng lãi suất)</a></p><p><a href=\"https://www.morningstar.com/news/dow-jones/202612046003/comex-gold-ends-the-week-321-higher-at-375640-data-talk\" target=\"_blank\" rel=\"noopener\">Morningstar (Dow Jones): Comex Gold Ends the Week 3.21% Higher at $3756.40, 4/12/2026 (vàng Comex, so với đỉnh và đầu năm)</a></p><p><a href=\"https://www.cnbc.com/2026/12/04/dollar-heads-for-sixth-weekly-gain-as-bets-on-fed-tightening-grow.html\" target=\"_blank\" rel=\"noopener\">CNBC: Dollar drops after jobs report but still up for the week, 4/12/2026 (đô la ở mức cao nhất 21 tháng, tuần tăng thứ sáu)</a></p></section>", "source": "When Lambo Vova tự viết", "link": "", "note": "", "at": 1796525880000, "originalCommentary": true, "captext": "Hình ảnh minh họa", "image": "2-wlv38-vang.jpg"}, {"id": "vn-index-xanh-ca-tuan-khoi-ngoai-ban-rong-3180-ty-2026-12-06", "title": "VN-Index xanh cả tuần, khối ngoại vẫn bán ròng hơn 3.180 tỷ. Từ đầu năm họ đã rút gần 132.000 tỷ", "summary": "Tuần 30/11 đến 4/12, VN-Index tăng 0,34% nhưng khối ngoại bán ròng tuần thứ ba liên tiếp. Màu xanh trên bảng điện chưa chắc là dòng tiền đồng thuận.", "imageAlt": "Minh họa thành phố bên sông lúc hoàng hôn với bầu trời xanh lá đầy nến tăng, bên dưới mặt sông một hàng sà lan lặng lẽ chở đồng xu phát sáng đi xa", "category": "Nhận định", "body": "<p>Nhìn bảng điện xanh, ai cũng muốn thở phào. Nhưng tiền có thật sự đi vào cùng màu xanh đó không?</p><p>Tuần 30/11 đến 4/12, theo Thời báo Ngân hàng, VN-Index đóng cửa ở 1.659,55 điểm, tăng 5,65 điểm, tương đương 0,34%. Đây là tuần tăng đầu tiên sau hai tuần giảm, khi chỉ số mất tổng cộng hơn 50 điểm. Trong 5 phiên có 2 phiên tăng và 3 phiên giảm. Ngày 1/12 chỉ số tăng 23,43 điểm lên 1.676,07, nhưng hai phiên sau đó mất hơn 26 điểm.</p><p>Trong khi đó, theo VietnamBiz, khối ngoại bán ròng hơn 3.184 tỷ đồng trên toàn thị trường trong tuần này, còn Thời báo Ngân hàng ghi 3.185 tỷ đồng, lệch nhau vài tỷ. Đây là tuần bán ròng thứ ba liên tiếp. Tuần trước đó họ bán ròng 5.638 tỷ đồng, theo Thời báo Ngân hàng. Tôi tự tính: từ 5.638 xuống 3.185 là giảm khoảng 44%. Đây là phép tính của tôi. Lũy kế từ đầu năm đến hết ngày 4/12, VietnamBiz ghi khối ngoại đã bán ròng 131.951 tỷ đồng, tương đương khoảng 5,06 tỷ USD.</p><p>Bên mua ròng có TCB khoảng 340 tỷ đồng, FPT khoảng 245 tỷ đồng, VNM khoảng 197 tỷ đồng (hai báo cáo lệch nhẹ vài tỷ). Bên bán ròng có chứng chỉ quỹ ETF FUEVFVND khoảng 780 tỷ đồng, VIC hơn 520 tỷ đồng và VHM khoảng 358 tỷ đồng. Nhóm ngân hàng đỡ chỉ số: theo Thời báo Ngân hàng, 7 trong 10 cổ phiếu đóng góp điểm tích cực nhất cho VN-Index là ngân hàng. VN30 tăng 0,77% còn HNX-Index giảm 1,07%.</p><p>Thanh khoản cũng chưa nóng. HoSE khớp khoảng 63.715 tỷ đồng cả tuần. Theo Chứng khoán VISC, giá trị khớp lệnh vẫn thấp hơn khoảng 12,5% so với bình quân 20 phiên. VISC cũng nói VN-Index đang nằm dưới các đường trung bình động MA10, MA20 và MA50, với vùng cản 1.690 điểm và vùng hỗ trợ 1.622 đến 1.630 điểm. Đó là nhận định của VISC, không phải của tôi.</p><h2>Nhận định</h2><p>Tôi không biết khối ngoại sẽ quay lại hay tiếp tục rút, và không ai nói trước được. Điều tôi thấy là màu xanh trên bảng điện và dòng tiền thật có thể đi hai hướng khác nhau. Khi chỉ số xanh, lòng tham dễ bật lên: \"chắc đáy rồi\". Khi nghe khối ngoại bán, nỗi sợ lại bật lên. Cả hai đều là cảm xúc, chưa phải kế hoạch. Quản trị vốn là chén thánh duy nhất, nên tôi đặt câu hỏi cho mình: volume vào lệnh của tôi có còn ổn nếu tuần này màu xanh hóa ra chỉ là một nhịp hồi? Đây là góc nhìn giáo dục của kênh, không phải khuyến nghị đầu tư.</p><section class=\"source\"><h3>Tham khảo</h3><p>Nhận định do When Lambo Vova tự viết dựa trên sự kiện và con số công khai. Không phải khuyến nghị mua bán hay dữ liệu giá hiện tại. Tham khảo các nguồn dưới đây, không viết lại bài của nguồn.</p><p><a href=\"https://thoibaonganhang.vn/nhom-ngan-hang-nang-do-vn-index-khoi-ngoai-van-manh-tay-ban-rong-191727.html\" target=\"_blank\" rel=\"noopener\">Thời báo Ngân hàng: Nhóm ngân hàng nâng đỡ VN-Index, khối ngoại vẫn mạnh tay bán ròng, của Nguyên Tình, 6/12/2026 (VN-Index tuần, bán ròng tuần trước đó, thanh khoản, nhận định của VISC)</a></p><p><a href=\"https://vietnambiz.vn/khoi-ngoai-ban-rong-hon-3100-ty-dong-trong-tuan-mot-ma-ngan-hang-bi-xa-hon-nghin-ty-2026125143734403.htm\" target=\"_blank\" rel=\"noopener\">VietnamBiz: Khối ngoại bán ròng hơn 3.100 tỷ đồng trong tuần, 5/12/2026 (bán ròng tuần, lũy kế từ đầu năm, các mã mua ròng và bán ròng; phép tính 44% là của tôi)</a></p></section>", "source": "When Lambo Vova tự viết", "link": "", "note": "", "at": 1796525820000, "originalCommentary": true, "captext": "Hình ảnh minh họa", "image": "3-wlv38-ngoai-ban.jpg"}, {"id": "viec-lam-my-giam-6000-tin-xau-co-thanh-tin-tot-2026-12-05", "title": "Mỹ mất 6.000 việc làm thay vì thêm 86.000. Tin xấu có biến thành tin tốt cho bạn không?", "summary": "Ngày 4/12, số việc làm phi nông nghiệp của Mỹ giảm 6.000 so với dự báo tăng 86.000. Vậy mà cổ phiếu vẫn giảm mạnh, vì thị trường không chấm điểm theo mong muốn của mình.", "imageAlt": "Minh họa văn phòng rộng gần như trống lúc hoàng hôn, chỉ một người ngồi một mình dưới đèn bàn nhìn ra thành phố với những cây nến đỏ xanh phản chiếu trên các tòa nhà", "category": "Nhận định", "body": "<p>Có những con số làm mình thấy lo cho người khác, rồi một giây sau lại tự hỏi: vậy thị trường sẽ phản ứng thế nào, và mình đang đứng ở đâu?</p><p>Ngày 4/12, Bộ Lao động Mỹ công bố số việc làm phi nông nghiệp tháng 11. Theo CNBC (bài của Jeff Cox), nền kinh tế Mỹ giảm 6.000 việc làm, trong khi dự báo trung bình của Dow Jones là tăng 86.000. Tôi tự trừ thử: chênh nhau 92.000 việc làm. Đây là phép tính của tôi. Tỷ lệ thất nghiệp lại giảm xuống 4%, nhưng CNBC giải thích là vì lực lượng lao động co lại 178.000 người.</p><p>Bài còn ghi các bản số cũ cũng bị sửa xuống. Việc làm tháng 10 được điều chỉnh xuống 144.000, giảm 21.000. Tháng 9 bị sửa giảm 57.000, chỉ còn tăng 3.000. Trung bình ba tháng gần nhất còn 47.000. Bà Heather Long, nhà kinh tế trưởng của Navy Federal Credit Union, nói với CNBC rằng đây là \"một báo cáo gây sốc\". Ông Torsten Slok của Apollo Global Management nói chuyện này làm công việc của Fed khó hơn: lạm phát cao đòi tăng lãi suất, còn thị trường lao động yếu lại đòi ngược lại.</p><p>Điều thú vị nằm ở chỗ này. Theo CNBC, cuộc họp của Fed diễn ra vào thứ Tư tuần sau, và thị trường vẫn dự kiến Fed tăng lãi suất 0,25 điểm phần trăm. Sau báo cáo, lợi suất trái phiếu Mỹ 10 năm giảm từ 5,08% xuống 5,018%, theo Investopedia. Vậy tin xấu về việc làm có làm cổ phiếu tăng không? Không. Cùng ngày, theo Investopedia, Nasdaq giảm 2,4%, S&amp;P 500 giảm 1,2% và Dow giảm 0,3%, chủ yếu vì cổ phiếu AI và chip rơi mạnh sau một bản tin khác.</p><p>Ông Chris Osmond, giám đốc đầu tư của Fifth Third Wealth Advisors, nói với Investopedia: \"Với cổ phiếu, tin xấu về kinh tế chỉ có thể thành tin tốt cho thị trường nếu lạm phát và lãi suất cùng giảm theo.\" Đọc câu này, tôi thấy rõ một nỗi đau quen thuộc. Mình hay mong \"tin xấu để Fed nhẹ tay, giá sẽ lên\". Nhưng thị trường không chấm điểm theo mong muốn của mình.</p><h2>Nhận định</h2><p>Tôi không biết Fed sẽ làm gì vào thứ Tư, và tôi nghĩ không ai biết chắc. Thứ tôi biết là một con số tốt hay xấu chỉ có nghĩa khi đặt cạnh kỳ vọng của đám đông. Quản trị vốn là chén thánh duy nhất, nên tôi không đặt cược cả tài khoản vào việc đoán một câu trả lời. Tôi chỉ hỏi: nếu tuần sau thị trường đi ngược điều mình nghĩ, volume vào lệnh của mình có còn nhỏ đủ để mình ngủ được không? Đây là góc nhìn giáo dục của kênh, không phải lời khuyên mua hay bán.</p><section class=\"source\"><h3>Tham khảo</h3><p>Nhận định do When Lambo Vova tự viết dựa trên sự kiện và con số công khai. Không phải khuyến nghị mua bán hay dữ liệu giá hiện tại. Tham khảo các nguồn dưới đây, không viết lại bài của nguồn.</p><p><a href=\"https://www.cnbc.com/2026/12/04/jobs-report-november-2026-.html\" target=\"_blank\" rel=\"noopener\">CNBC: Jobs report November 2026, của Jeff Cox, 4/12/2026 (số việc làm, tỷ lệ thất nghiệp, các bản sửa số, lời bà Heather Long, ông Torsten Slok; phép trừ 92.000 là của tôi)</a></p><p><a href=\"https://www.investopedia.com/stock-market-today-dow-jones-s-and-p-500-nasdaq-12042026-12337012\" target=\"_blank\" rel=\"noopener\">Investopedia: Markets News, Dec. 4, 2026, của Stephen Wisnefski và David Marino-Nachison (Nasdaq, S&P 500, Dow, lợi suất 10 năm, lời ông Chris Osmond)</a></p></section>", "source": "When Lambo Vova tự viết", "link": "", "note": "", "at": 1796439540000, "originalCommentary": true, "captext": "Hình ảnh minh họa", "image": "1-wlv37-viec-lam.jpg"}, {"id": "tin-don-chua-kiem-chung-thanh-ly-3-65-ty-usd-2026-12-05", "title": "Một tin đồn chưa có bằng chứng, 3,65 tỷ USD bị thanh lý. Bạn sợ sự thật hay sợ tin đồn?", "summary": "Ngày 4/12, Bitcoin rơi về khoảng 45.000 USD khi một bài đăng chưa có bằng chứng về OpenAI lan ra. Một nhà khoa học của OpenAI đã bác bỏ, nhưng 3,65 tỷ USD vị thế đã bị đóng.", "imageAlt": "Minh họa một bàn tay cầm điện thoại có bong bóng chat dấu hỏi phát sáng, phía sau là khu rừng đêm đang cháy với ngọn lửa hình những cây nến đỏ đổ xuống", "category": "Nhận định", "body": "<p>Có một cảm giác tệ hơn cả mất tiền: mất tiền mà không biết vì sao, chỉ biết trên mạng ai cũng đang nói về một điều gì đó chưa ai kiểm chứng.</p><p>Theo FXStreet (bài của Michael Ebiekutan), ngày 4/12 Bitcoin rơi xuống khoảng 45.000 USD, giảm 15% trong 24 giờ. Ethereum giảm 14% còn khoảng 1.400 USD, BNB giảm 17%, XRP giảm 16%, Solana giảm 18%. Cùng bài này dẫn dữ liệu CoinGlass: trong 24 giờ có 3,65 tỷ USD vị thế bị thanh lý, riêng Bitcoin chiếm 2 tỷ USD và Ethereum 581 triệu USD. Tôi tự chia: 2 trên 3,65 là khoảng 55%. Đây là phép tính của tôi. Thanh lý là khi sàn tự đóng vị thế vay đòn bẩy của người chơi vì tài khoản không còn đủ ký quỹ.</p><p>Điều làm cú rơi thêm sốc là nguồn cơn. FXStreet viết rằng nhà đầu tư và nhân vật mạng Martin Shkreli đăng trên X rằng OpenAI đã báo cho giới tình báo Mỹ về một thuật toán có thể giúp máy tính thường giải hiệu quả một số bài toán lượng tử. Bài đăng không có bằng chứng. Một nhà khoa học của OpenAI, ông Dan Roberts, trả lời: \"Có thể xác nhận là chúng tôi không có kết quả này.\" Một cựu nhà nghiên cứu của OpenAI, ông Will DePue, cũng nói với FXStreet là các nguồn cấp cao cho biết tuyên bố đó sai.</p><p>Trước đó vài ngày, theo FXStreet, Cơ quan An ninh Quốc gia Mỹ đã cảnh báo về mật mã, nên nỗi lo vốn đã có sẵn. Ông Ki Young Ju, người sáng lập CryptoQuant, viết: \"Làm yếu mật mã và phá được mật mã là hai việc rất khác nhau.\" Ông nói thêm chưa có cuộc tấn công thực tế nào vào đường cong mà Bitcoin dùng, và rằng Bitcoin là phần mềm, phần mềm thì nâng cấp được. Investopedia cùng ngày ghi Bitcoin có lúc xuống dưới 50.000 USD, mức thấp nhất từ đầu năm 2024.</p><h2>Nhận định</h2><p>Tôi không biết rủi ro lượng tử với Bitcoin thật sự lớn tới đâu, và bài này không nói ai đúng ai sai. Tôi chỉ thấy một điều: khi một tin chưa có bằng chứng gặp đòn bẩy, người ta bị đóng vị thế trước khi kịp kiểm tra sự thật. Quản trị vốn là chén thánh duy nhất, nên nếu mình dùng đòn bẩy, volume vào lệnh phải nhỏ đến mức một tin đồn không đủ sức xóa tài khoản của mình. Đây là góc nhìn giáo dục của kênh, không phải lời khuyên mua hay bán.</p><section class=\"source\"><h3>Tham khảo</h3><p>Nhận định do When Lambo Vova tự viết dựa trên sự kiện và con số công khai. Không phải khuyến nghị mua bán hay dữ liệu giá hiện tại. Tham khảo các nguồn dưới đây, không viết lại bài của nguồn.</p><p><a href=\"https://www.fxstreet.com/cryptocurrencies/news/bitcoin-drops-to-45k-as-openai-rumor-sparks-36b-liquidations-202612050111\" target=\"_blank\" rel=\"noopener\">FXStreet: Bitcoin drops to $45K as OpenAI rumor sparks $3.6B liquidations, của Michael Ebiekutan, 5/12/2026 (giá, thanh lý CoinGlass, lời ông Dan Roberts, ông Will DePue, ông Ki Young Ju; phép chia 55% là của tôi)</a></p><p><a href=\"https://www.investopedia.com/stock-market-today-dow-jones-s-and-p-500-nasdaq-12042026-12337012\" target=\"_blank\" rel=\"noopener\">Investopedia: Markets News, Dec. 4, 2026 (Bitcoin dưới 50.000 USD, mức thấp nhất từ đầu năm 2024)</a></p></section>", "source": "When Lambo Vova tự viết", "link": "", "note": "", "at": 1796439480000, "originalCommentary": true, "captext": "Hình ảnh minh họa", "image": "2-wlv37-tin-don.jpg"}, {"id": "khoi-ngoai-mua-rong-fpt-169-ty-phan-con-lai-2026-12-05", "title": "Khối ngoại mua ròng 165 tỷ, riêng FPT đã 169 tỷ. Vậy phần còn lại của sàn đang làm gì?", "summary": "Phiên 4/12, VN-Index tăng 0,59% và khối ngoại quay lại mua ròng sau 4 phiên bán. Nhưng riêng FPT đã lớn hơn cả số mua ròng chung trên HoSE.", "imageAlt": "Minh họa một nhà đầu tư nhìn từ phía sau trên sân thượng, nhìn thành phố bên sông lúc chạng vạng, một cây nến xanh khổng lồ phát sáng giữa nhiều cây nến nhỏ đỏ xanh lẫn lộn", "category": "Nhận định", "body": "<p>Sau vài phiên đỏ, một phiên xanh làm mình thở ra. Rồi trong đầu bật ngay một câu: có phải đáy rồi không? Đó là lúc cần nhìn kỹ nhất.</p><p>Phiên 4/12, theo CafeF và VnExpress, VN-Index tăng 9,81 điểm, tức 0,59%, lên 1.659,55 điểm. Theo CafeF, chỉ số mở cửa tăng, yếu dần, đảo chiều giảm vào cuối phiên sáng, rồi bật mạnh về cuối phiên chiều, đặc biệt trong đợt ATC. Khối ngoại trước đó bán ròng liên tiếp 4 phiên, theo VnExpress. Phiên này họ quay lại mua ròng 165 tỷ đồng trên HoSE, và khoảng 220 tỷ đồng nếu tính cả ba sàn theo CafeF.</p><p>Con số tôi chú ý nhất: FPT được khối ngoại mua ròng 169 tỷ đồng, theo cả CafeF và VnExpress. Tôi tự trừ: 165 trừ 169 là âm 4 tỷ. Đây là phép tính của tôi. Nghĩa là nếu chỉ nhìn HoSE, riêng FPT đã lớn hơn cả số mua ròng chung, và phần còn lại của sàn, cộng trừ lại, hơi bán ròng. Trong các mã bị bán ròng, CafeF ghi HDB dẫn đầu với 143 tỷ đồng, rồi STB 47 tỷ đồng và VPL 33 tỷ đồng. Chiều mua còn có TCB 95 tỷ đồng, MBB 78 tỷ đồng, DMX 64 tỷ đồng và FRT 44 tỷ đồng.</p><p>Bức tranh chung cũng chưa thật đồng thuận. Theo VnExpress, số mã tăng là 148 và số mã giảm là 139, chênh không nhiều. Thanh khoản HoSE tăng khoảng 5,5% lên gần 13.600 tỷ đồng, nhưng VnExpress nhận xét vẫn thấp so với giai đoạn trước. Cả tuần, VN-Index tăng 5,65 điểm, chấm dứt chuỗi hai tuần mất điểm liên tiếp. Còn Chứng khoán SHS, theo VnExpress, vẫn nhận định xu hướng ngắn hạn của chỉ số đang suy giảm và vùng cản gần 1.700 điểm.</p><h2>Nhận định</h2><p>Tôi không nói đây là đáy hay không phải đáy, vì không ai chắc điều đó. Cái tôi thấy là một phiên xanh có thể do vài mã lớn kéo, trong khi đám đông chưa đi cùng. Khi vừa qua nỗi sợ, mình rất dễ chuyển sang nỗi sợ lỡ chuyến. Quản trị vốn là chén thánh duy nhất, nên với tôi việc cần làm là tự hỏi: mình đang vào lệnh vì kế hoạch, hay vì vừa thấy một cây nến xanh? Và volume vào lệnh có vẫn nằm trong mức lỗ tối đa mình đã chọn từ trước không? Đây là góc nhìn giáo dục của kênh, không phải khuyến nghị đầu tư.</p><section class=\"source\"><h3>Tham khảo</h3><p>Nhận định do When Lambo Vova tự viết dựa trên sự kiện và con số công khai. Không phải khuyến nghị mua bán hay dữ liệu giá hiện tại. Tham khảo các nguồn dưới đây, không viết lại bài của nguồn.</p><p><a href=\"https://cafef.vn/khoi-ngoai-dao-chieu-mua-rong-phien-vn-index-tang-diem-rot-hon-tram-ty-gom-mot-co-phieu-hot-188261204152253111.chn\" target=\"_blank\" rel=\"noopener\">CafeF: Khối ngoại đảo chiều mua ròng phiên VN-Index tăng điểm, của Mai Chi, 4/12/2026 (VN-Index, khối ngoại các sàn, FPT, HDB, STB, TCB, MBB)</a></p><p><a href=\"https://vnexpress.net/chung-khoan-tang-theo-da-mua-rong-cua-khoi-ngoai-5152437.html\" target=\"_blank\" rel=\"noopener\">VnExpress: Chứng khoán tăng theo đà mua ròng của khối ngoại, 4/12/2026 (chuỗi 4 phiên bán ròng, 148 mã tăng 139 mã giảm, thanh khoản, nhận định của SHS; phép trừ 165 trừ 169 là của tôi)</a></p></section>", "source": "When Lambo Vova tự viết", "link": "", "note": "", "at": 1796439420000, "originalCommentary": true, "captext": "Hình ảnh minh họa", "image": "3-wlv37-khoi-ngoai-mua.jpg"}, {"id": "bitcoin-roi-duoi-52000-canh-bao-nsa-2026-12-04", "title": "Bitcoin rơi dưới 52.000 USD chỉ vì một cảnh báo chưa ai đo được. Bạn sợ giá, hay sợ thứ mình không hiểu?", "summary": "Ngày 3/12, Bitcoin tụt dưới 52.000 USD sau cảnh báo của NSA về mã hóa và máy tính lượng tử. Chính NSA nói chưa có mối đe dọa tức thời, vậy mà giá có lúc giảm hơn 10% trong một ngày.", "imageAlt": "Minh họa một người đứng một mình trước cánh cửa kho báu bằng thép có đồng xu phát sáng, một vết nứt ánh sáng xanh chạy ngang cửa, biểu đồ nến đỏ phía sau", "category": "Nhận định", "body": "<p>Có một loại nỗi sợ khó chịu nhất: sợ thứ mình không hiểu. Giá giảm thì mình còn nhìn thấy. Còn một chữ \"mã hóa\" hay \"lượng tử\" xuất hiện trên tiêu đề, là tim mình tự động hụt một nhịp.</p><p>Ngày 3/12, đúng như vậy. Theo AP (bài của Stan Choe), Bitcoin tụt xuống dưới 52.000 USD, quay về mức của hai năm trước. Chỉ một ngày trước, chiều thứ Tư 2/12 giờ Mỹ, giá còn trên 59.000 USD. Đầu năm nay giá khoảng 97.000 USD. Tôi tự tính thử: từ 97.000 xuống 52.000 là giảm khoảng 46%. Đây là phép tính của tôi, không phải số của AP.</p><p>Nguyên nhân thị trường chú ý là một cảnh báo của Cơ quan An ninh Quốc gia Mỹ (NSA). AP viết rằng NSA cho biết các công ty AI đã báo cho họ những phát hiện gần đây, mà nếu kết hợp với tiến bộ của máy tính lượng tử thì có thể là \"một mối đe dọa đáng kể\" với các hệ thống mã hóa bảo vệ thông tin nhạy cảm. Nhưng cũng chính NSA, trong thông báo chung với hai cơ quan khác của Mỹ, nói rằng những tiến bộ này \"không tạo ra mối đe dọa tức thời và lan rộng\" với lớp mã hóa đó.</p><p>Theo crypto.news, thông báo không chỉ ra một cuộc tấn công nào nhắm vào Bitcoin. Bitcoin dùng chữ ký số để xác nhận giao dịch, nên người ta lo vì nó nằm trong ngành sống bằng mã hóa. Cùng bài này ghi giá mở cửa ngày 3/12 là 58.934,83 USD, đáy trong ngày 50.855 USD, và có lúc giảm 10,4% xuống khoảng 52.816 USD.</p><p>Có một chi tiết làm tôi nghĩ nhiều. Cũng theo crypto.news, hôm 2/12 các quỹ ETF Bitcoin giao ngay ở Mỹ đã hút vào ròng 190,2 triệu USD, chấm dứt chuỗi 10 phiên liền bị rút vốn. Đó là tin tốt. Vậy mà sáng hôm sau giá vẫn rơi hơn 10%. Nghĩa là một tin tốt về dòng tiền không đỡ nổi một nỗi sợ mới, khi nỗi sợ ấy chưa ai đo được.</p><p>Cũng theo AP, cổ phiếu Coinbase giảm 11,1% trong phiên khi Bitcoin rơi. Chỉ số RSI 14 ngày của Bitcoin, theo crypto.news, xuống 17,93, tức vùng mà nhiều người gọi là bán quá mức. Tôi không đọc đó là tín hiệu mua. Tôi đọc đó là dấu vết của nỗi sợ rất đậm.</p><h2>Nhận định</h2><p>Tôi không biết rủi ro lượng tử thật sự lớn đến đâu và bao giờ. Chính NSA cũng nói chưa có mối đe dọa tức thời. Thứ tôi biết chắc là phản ứng của đám đông: khi có một rủi ro mà không ai đo được, giá thường phản ứng trước, hiểu sau. Với tôi, bài học nằm ở quản trị vốn, thứ tôi vẫn gọi là chén thánh duy nhất. Nếu một tiêu đề có thể làm tài sản rơi hơn 10% trong một ngày, thì volume vào lệnh của mình phải nhỏ đến mức mình vẫn bình tĩnh đọc tiếp, thay vì bấm bán trong hoảng loạn. Đây là góc nhìn giáo dục của kênh, không phải lời khuyên mua hay bán.</p><section class=\"source\"><h3>Tham khảo</h3><p>Nhận định do When Lambo Vova tự viết dựa trên sự kiện và con số công khai. Không phải khuyến nghị mua bán hay dữ liệu giá hiện tại. Tham khảo các nguồn dưới đây, không viết lại bài của nguồn.</p><p><a href=\"https://www.wjtv.com/news/business/ap-asian-stocks-are-mixed-as-the-nvidia-inquiry-widens-in-the-us/\" target=\"_blank\" rel=\"noopener\">AP (đăng lại trên WJTV): Bitcoin tumbles below $52,000 as US stocks swing with Nvidia, của Stan Choe, 3/12/2026 (giá Bitcoin, cảnh báo của NSA, Coinbase giảm 11,1%; phép tính giảm 46% là của tôi)</a></p><p><a href=\"https://crypto.news/bitcoin-price-50000-selloff-december-3/\" target=\"_blank\" rel=\"noopener\">crypto.news: Bitcoin drops to $50,855 after record ETF outflows, của Lawrence Mondal, 3/12/2026 (giá mở cửa, đáy 50.855 USD, dòng vốn ETF ngày 2/12, RSI 17,93)</a></p></section>", "source": "When Lambo Vova tự viết", "link": "", "note": "", "at": 1796352840000, "originalCommentary": true, "captext": "Hình ảnh minh họa", "image": "1-wlv36-btc.jpg"}, {"id": "mot-tin-hai-ket-qua-co-phieu-bao-mat-2026-12-04", "title": "Cùng một tin, Bitcoin rơi, cổ phiếu bảo mật tăng 15%. Bạn là người được, người mất, hay người đến sau?", "summary": "Ngày 3/12, cảnh báo của NSA về mã hóa làm Coinbase giảm 11,1% nhưng Cloudflare và Palo Alto tăng hơn 15% theo AP. Ba chỉ số chính lại gần như đứng yên.", "imageAlt": "Minh họa một con phố chia đôi: bên trái mưa và bóng người vội vã, nến đỏ; bên phải trời sáng, tấm khiên ổ khóa phát sáng và nến xanh đi lên", "category": "Nhận định", "body": "<p>Cùng một tin, có người mất tiền, có người được tiền. Và người thứ ba, đến sau cùng, hay là người mua đắt nhất.</p><p>Hôm 3/12, bản tin của NSA về mã hóa làm Bitcoin rơi. Theo AP, cùng lúc đó cổ phiếu Coinbase giảm 11,1%. Nhưng cũng chính tin này lại đẩy các cổ phiếu an ninh mạng và máy tính lượng tử đi lên. AP ghi Cloudflare tăng 15,3%, Palo Alto Networks tăng 15,2% và là một trong những lực đẩy mạnh nhất cho chỉ số S&amp;P 500. IBM tăng 8,7%, vì các nhà phân tích của Citi nói chương trình điện toán lượng tử của IBM có \"cơ hội nhận ngân sách rất hấp dẫn\". Đây là các số trong phiên theo AP, chưa phải giá đóng cửa.</p><p>Ông Matthew Prince, giám đốc điều hành Cloudflare, viết trên mạng xã hội, theo AP: \"Đừng phớt lờ chuyện này. Đừng đánh giá thấp. Đúng, chúng tôi đã được báo về một việc. Đúng, đó là chuyện lớn. Không, chúng tôi chưa thể nói hết chi tiết.\" Ông kêu gọi mọi người chuyển sang hệ thống mã hóa sẵn sàng cho sức mạnh của máy tính lượng tử.</p><p>Vậy bức tranh cả ngày là gì? Theo RTTNews, chỉ số Dow giảm 100,45 điểm, tức 0,2%, còn 51.156,87 điểm và chấm dứt chuỗi bảy phiên tăng. S&amp;P 500 tăng 4,72 điểm lên 7.405,98. Nasdaq tăng 84,01 điểm lên 24.773,02. Nhìn vào ba con số ấy, mình tưởng ngày 3/12 yên ả. Thật ra bên trong có cổ phiếu tăng 15% và cổ phiếu giảm 11% trong cùng một phiên.</p><p>Điều tôi thấy rõ là nỗi đau của người đứng ngoài. Thấy cổ phiếu tăng 15% trong một ngày, cảm giác lỡ chuyến rất mạnh. Nhưng lúc mình thấy tin thì giá đã chạy xong phần đầu. Người mua lúc đó đang trả giá cho câu chuyện, không còn trả giá cho thông tin.</p><h2>Nhận định</h2><p>Tôi không nói cổ phiếu bảo mật sẽ tăng hay giảm tiếp. Tôi cũng không biết. Điều tôi rút ra là nỗi sợ của người này luôn nằm sẵn cạnh cơ hội của người kia, nhưng cơ hội ấy thường đã được định giá khi tin đến tay mình. Quản trị vốn là chén thánh duy nhất, nên trước khi đuổi theo một mã vừa tăng mạnh, tôi tự hỏi hai câu: mức lỗ tối đa của mình là bao nhiêu, và volume vào lệnh có nhỏ đủ để nếu giá quay đầu, mình vẫn đứng vững không. Đây là góc nhìn giáo dục của kênh, không phải khuyến nghị đầu tư.</p><section class=\"source\"><h3>Tham khảo</h3><p>Nhận định do When Lambo Vova tự viết dựa trên sự kiện và con số công khai. Không phải khuyến nghị mua bán hay dữ liệu giá hiện tại. Tham khảo các nguồn dưới đây, không viết lại bài của nguồn.</p><p><a href=\"https://www.wjtv.com/news/business/ap-asian-stocks-are-mixed-as-the-nvidia-inquiry-widens-in-the-us/\" target=\"_blank\" rel=\"noopener\">AP (đăng lại trên WJTV): Bitcoin tumbles below $52,000 as US stocks swing with Nvidia, của Stan Choe, 3/12/2026 (Cloudflare, Palo Alto Networks, IBM, Coinbase, lời ông Matthew Prince; số trong phiên)</a></p><p><a href=\"https://www.rttnews.com/3720364/u-s-stocks-close-narrowly-mixed-following-choppy-trading-day.aspx?type=uscom\" target=\"_blank\" rel=\"noopener\">RTTNews: U.S. Stocks Close Narrowly Mixed Following Choppy Trading Day, 3/12/2026 (số đóng cửa của Dow, S&P 500, Nasdaq)</a></p></section>", "source": "When Lambo Vova tự viết", "link": "", "note": "", "at": 1796352780000, "originalCommentary": true, "captext": "Hình ảnh minh họa", "image": "2-wlv36-hai-nua.jpg"}, {"id": "vhm-giam-gan-san-khoi-ngoai-ban-vic-2026-12-04", "title": "Hai mã cùng bị khối ngoại bán hơn 380 tỷ. Một mã giảm 0,7%, một mã gần sàn. Vì sao?", "summary": "Phiên 3/12, VN-Index giảm 1,2% và khối ngoại bán ròng 974 tỷ đồng trên HoSE. VIC và VHM bị bán cỡ ngang nhau, nhưng giá VIC giảm nhẹ còn VHM giảm 6,8%.", "imageAlt": "Minh họa một nhà đầu tư nhìn từ phía sau, cầm điện thoại, đứng trước bảng điện đỏ lớn trong sảnh chứng khoán, tòa nhà cao chìm xuống vạch sàn đỏ giữa thành phố lúc hoàng hôn", "category": "Nhận định", "body": "<p>Thấy một cổ phiếu trụ giảm gần sàn, tay mình hay run trước cả khi đầu kịp nghĩ. Nhất là khi nghe nói khối ngoại đang bán.</p><p>Phiên 3/12, VN-Index giảm 20 điểm, tức 1,2%, xuống 1.649,74 điểm, theo DNSE và Nhân Dân. Theo DNSE, VHM đóng cửa giảm 6,8%, gần mức giá sàn, với hơn 19,4 triệu cổ phiếu khớp lệnh và khối ngoại bán ròng 6,88 triệu cổ phiếu. Tôi tự chia thử: 6,88 trên 19,4 là khoảng 35%. Đây là phép tính của tôi, và bài của DNSE không nói rõ số bán ròng có gồm giao dịch thỏa thuận hay không, nên chỉ nên xem là con số tham khảo.</p><p>Theo CafeF, dẫn số liệu Vietcap, khối ngoại bán ròng 974 tỷ đồng trên HoSE. Đứng đầu là VIC với 404 tỷ đồng, theo sau là VHM với 385 tỷ đồng. Tôi tự cộng: 404 cộng 385 là 789 tỷ, khoảng 81% của 974 tỷ. Đây cũng là phép tính của tôi.</p><p>Đến đây là chỗ tôi thấy thú vị. Hai mã bị khối ngoại bán ròng gần như cùng cỡ, nhưng giá phản ứng hoàn toàn khác. Theo DNSE, VIC chỉ giảm nhẹ 0,7%, còn VHM giảm 6,8%. Bài báo không giải thích vì sao, và tôi cũng không đoán. Điều rõ ràng là: số tiền bán ra không tự quyết định giá. Giá còn tùy có bao nhiêu người sẵn sàng đứng ra mua lại ở mỗi mức.</p><p>Còn bức tranh chung? DNSE ghi 74 mã tăng và 234 mã giảm. CafeF ghi sàn HoSE có 70 mã tăng, 227 mã giảm và 53 mã đứng giá, hai nguồn đếm hơi khác nhau nên bài này dùng số của DNSE. Giá trị giao dịch trên HoSE là 12.874,93 tỷ đồng, giảm 6,2% so với phiên trước, và theo DNSE khối lượng giảm 8,97%. Ở chiều ngược lại, khối ngoại vẫn mua ròng hơn 60 tỷ đồng ở mỗi mã FPT và VNM theo CafeF và DNSE, còn KLB tăng trần.</p><h2>Nhận định</h2><p>Tôi không biết vì sao VHM giảm mạnh hơn VIC nhiều như vậy, và tôi không nghĩ ai ngoài cuộc biết chắc. Nhưng nó nhắc tôi rằng một mã có thể lao xuống gần sàn trong một phiên, bất kể mình thấy câu chuyện của nó hấp dẫn thế nào. Quản trị vốn là chén thánh duy nhất. Với tôi, câu hỏi trước khi vào lệnh không phải là mã này mạnh cỡ nào, mà là: nếu nó giảm 6,8% trong một ngày, volume vào lệnh của mình có còn giữ mình tỉnh táo không? Nếu câu trả lời là không, thì vấn đề nằm ở volume, không nằm ở mã. Đây là góc nhìn giáo dục của kênh, không phải khuyến nghị đầu tư.</p><section class=\"source\"><h3>Tham khảo</h3><p>Nhận định do When Lambo Vova tự viết dựa trên sự kiện và con số công khai. Không phải khuyến nghị mua bán hay dữ liệu giá hiện tại. Tham khảo các nguồn dưới đây, không viết lại bài của nguồn.</p><p><a href=\"https://www.dnse.com.vn/senses/tin-tuc/chung-khoan-ngay-312-vn-index-lui-ve-duoi-nguong-1650-diem-35308142\" target=\"_blank\" rel=\"noopener\">DNSE: Chứng khoán ngày 3/12, VN-Index lùi về dưới ngưỡng 1.650 điểm, 3/12/2026 (VHM, VIC, số mã tăng giảm, thanh khoản; các tỷ lệ 35% và 81% là phép chia, phép cộng của tôi)</a></p><p><a href=\"https://cafef.vn/khoi-ngoai-thang-tay-ban-rong-gan-1000-ty-dong-trong-ngay-vn-index-giam-sau-dau-la-tam-diem-xa-hang-188261203152726512.chn\" target=\"_blank\" rel=\"noopener\">CafeF: Khối ngoại thẳng tay bán ròng gần 1.000 tỷ đồng trong ngày VN-Index giảm sâu, của Ngọc Ly, 3/12/2026 (số liệu Vietcap: bán ròng 974 tỷ đồng, VIC 404 tỷ, VHM 385 tỷ)</a></p><p><a href=\"https://nhandan.vn/infographic-chung-khoan-ngay-312-vn-index-mat-20-diem-khoi-ngoai-ban-rong-hon-970-ty-dong-post1007342.html\" target=\"_blank\" rel=\"noopener\">Báo Nhân Dân: Chứng khoán ngày 3/12, VN-Index mất 20 điểm, 3/12/2026 (VN-Index 1.649,74 điểm, thanh khoản HoSE)</a></p></section>", "source": "When Lambo Vova tự viết", "link": "", "note": "", "at": 1796352720000, "originalCommentary": true, "captext": "Hình ảnh minh họa", "image": "3-wlv36-vhm.jpg"}, {"id": "etf-bitcoin-rut-von-10-ngay-2026-12-03", "title": "Mười ngày liền bị rút tiền khỏi quỹ ETF Bitcoin. Bạn vẫn đang chờ ai đó mua giúp mình?", "summary": "Theo CoinDesk, quỹ ETF Bitcoin giao ngay ở Mỹ vừa có chuỗi 10 ngày liền bị rút vốn, tổng khoảng 4,2 tỷ USD. Giá hễ vượt 60.000 USD là lực mua lại biến mất.", "imageAlt": "Minh họa một người ngồi một mình trên ghế ở sân ga đêm mưa, nhìn về phía ánh đèn xa của chuyến tàu chưa tới, biểu đồ nến đỏ phản chiếu trên nền ướt", "category": "Nhận định", "body": "<p>Có một niềm tin rất người mà ít ai nói ra. Là mình giữ một đồng coin đang đỏ, rồi thầm mong sẽ có ai đó đến mua giúp mình.</p><p>Vậy thì hãy nhìn xem ai đang đến, và ai đang đi. Theo CoinDesk ngày 2/12, các quỹ ETF Bitcoin giao ngay ở Mỹ vừa bị rút ròng thêm 314 triệu USD trong ngày 1/12. Đó là ngày thứ 10 liên tiếp bị rút vốn. Theo số liệu của SoSoValue mà CoinDesk dẫn, cả chuỗi 10 ngày này đã rút khoảng 4,2 tỷ USD. Tháng 11 còn có mức rút kỷ lục 6,2 tỷ USD. Chuỗi rút vốn kỷ lục trước đó, hồi tháng 6, kéo dài 13 ngày và rút 4,4 tỷ USD, nên chuỗi lần này chỉ còn thiếu một chút là chạm mốc ấy.</p><p>Con số tôi tự chia: 4,2 tỷ chia cho 10 ngày là khoảng 420 triệu USD mỗi ngày. Đây là phép tính của tôi, không phải số của CoinDesk. Nghĩa là gần như mỗi sáng thức dậy, lại có thêm một lượng tiền lớn rời quỹ.</p><p>CoinDesk viết rằng giá Bitcoin có lúc vọt lên trên 60.400 USD, thậm chí hôm thứ Ba chạm 61.400 USD khi nỗi lo về nghiên cứu mật mã của Anthropic dịu bớt. Nhưng mỗi lần giá vượt mốc 60.000 USD, lực cầu giao ngay lại biến mất. Trong 24 giờ, Bitcoin giảm 2,4%, quay về gần 59.600 USD. Trên thị trường quyền chọn, trong sáu hợp đồng được giao dịch nhiều nhất thì có bốn là quyền chọn bán, tức loại hợp đồng người ta mua để phòng lúc giá rơi. Hợp đồng đứng đầu là loại đáo hạn ngày 4/12 ở mức 58.000 USD.</p><p>Ông Simon-Peter Massabni, trưởng bộ phận phát triển kinh doanh của XS.com, nói với CoinDesk rằng nếu Bitcoin rơi xuống dưới 60.000 USD lần nữa thì nhịp lên 61.400 USD quá ngắn để xác nhận xu hướng đảo chiều. Theo ông, dấu hiệu sớm cho thấy áp lực bán đang dịu là giá giữ được trên mốc đó và dòng vốn ròng chảy vào trở lại.</p><p>Đọc xong, tôi thấy nỗi đau nằm ở chỗ này. Một cú hồi làm mình hy vọng. Hy vọng làm mình ngồi yên. Ngồi yên thì dễ, cho đến khi cú hồi tan và mình nhận ra người mà mình tưởng sẽ đến mua, thật ra vẫn đang đi ra.</p><h2>Nhận định</h2><p>Tôi không biết ngày mai dòng tiền ETF sẽ quay lại hay còn rút tiếp. Không ai biết. Nhưng tôi biết một điều: kế hoạch không nên đặt ở chỗ chờ người khác cứu mình. Quản trị vốn là chén thánh duy nhất, nên câu hỏi tôi tự đặt là: nếu giá về 58.000 USD mà không ai mua giúp, volume vào lệnh của mình có còn khiến mình ngủ được không? Còn nếu giá bật qua 61.400 USD rồi lại tụt, mình có đang vào lệnh vì kế hoạch, hay vì sợ lỡ nhịp? Đây là góc nhìn giáo dục của kênh, không phải lời khuyên mua hay bán.</p><section class=\"source\"><h3>Tham khảo</h3><p>Nhận định do When Lambo Vova tự viết dựa trên sự kiện và con số công khai. Không phải khuyến nghị mua bán hay dữ liệu giá hiện tại. Tham khảo các nguồn dưới đây, không viết lại bài của nguồn.</p><p><a href=\"https://www.coindesk.com/markets/2026/12/02/spot-bitcoin-etf-outflow-streak-hits-10-days-as-price-rebound-fades\" target=\"_blank\" rel=\"noopener\">CoinDesk: Spot bitcoin ETF outflow streak hits 10 days as price rebound fades, 2/12/2026, của Omkar Godbole và Francisco Rodrigues (số liệu dòng vốn ETF là của SoSoValue theo CoinDesk dẫn; 420 triệu USD mỗi ngày là phép chia của tôi)</a></p></section>", "source": "When Lambo Vova tự viết", "link": "", "note": "", "at": 1796266680000, "originalCommentary": true, "captext": "Hình ảnh minh họa", "image": "1-wlv35-etf.jpg"}, {"id": "vang-bat-manh-nguoi-ban-khong-phai-chay-2026-12-03", "title": "Vàng bật hơn 2% sau một con số việc làm yếu. Ai đang mua vì tin, ai đang mua vì sợ?", "summary": "Ngày 2/12, vàng tăng mạnh sau số liệu việc làm ADP yếu hơn dự báo. Một chuyên gia nói lệnh mua lại của người bán khống cũng đang đẩy giá.", "imageAlt": "Minh họa một người đàn ông lo lắng cầm điện thoại đứng cạnh kho vàng thỏi sáng rực, sau lớp kính là những bóng người đang chạy vội", "category": "Nhận định", "body": "<p>Có những lúc tin xấu làm giá tài sản tăng, và đầu óc mình không theo kịp. Hôm 2/12 là một lúc như thế với vàng.</p><p>Theo CNBC, số liệu việc làm khu vực tư nhân của Mỹ do ADP công bố cho thấy tháng 11 chỉ thêm 76.000 việc làm, thấp hơn dự báo 80.000 của các nhà kinh tế do Reuters khảo sát. Tháng 10 bị điều chỉnh xuống còn 67.000 việc làm, từ mức 86.000 công bố trước đó. Tôi tự tính thử: thấp hơn dự báo 4.000 việc làm, tức 5%, và tháng 10 bị sửa giảm 19.000. Đây là phép tính của tôi.</p><p>Sau số liệu đó, giá vàng giao ngay tăng 1,3% lên 3.651,22 USD một ounce lúc 13 giờ 49 giờ New York, có lúc tăng hơn 2% trong phiên. Bạc tăng 3,2% lên 44,91 USD, bạch kim tăng 1,9% lên 1.332,63 USD, paladi tăng 7,9% lên 967,78 USD. Ông Bob Haberkorn, chiến lược gia thị trường cấp cao ở StoneX, nói với CNBC rằng số liệu yếu hơn dự báo là thêm một lý do để người ta nghi ngờ Fed có thể tăng lãi suất mạnh như họ đã nói hay không.</p><p>Nhưng có một câu trong bài khiến tôi dừng lại. Ông Chris Gaffney, chủ tịch bộ phận thị trường thế giới ở EverBank, nói rằng việc các lệnh bán khống bị mua lại đang giúp nhịp tăng ngắn hạn này, vì tất cả kim loại quý đã tích lũy nhiều vị thế bán khống trước đó. Nói đơn giản, bán khống là vay để bán, hy vọng giá giảm. Khi giá bật lên, những người ấy sợ lỗ thêm nên phải mua lại. Chính lệnh mua lại, vì sợ, cũng đẩy giá lên.</p><p>Điều đó không có nghĩa nhịp tăng là giả. Tôi chỉ muốn nói rằng không phải ai mua vàng hôm đó cũng vì tin vào vàng. Có người mua vì sợ mất thêm tiền. Và nỗi sợ của người khác, khi đẩy giá lên, lại gieo nỗi sợ lỡ chuyến vào lòng người đứng ngoài.</p><p>Thị trường còn nhiều câu hỏi mở. Bảng lương phi nông nghiệp tháng 11 sẽ công bố vào thứ Sáu, và cuộc họp chính sách của Fed diễn ra vào tuần tới. Một con số yếu của ADP chưa chắc báo trước con số của thứ Sáu.</p><h2>Nhận định</h2><p>Khi giá bật mạnh vì tin tức, câu hỏi hữu ích nhất của tôi là: lúc này mình muốn mua vì kế hoạch, hay vì sợ lỡ chuyến? Quản trị vốn là chén thánh duy nhất, nên với tôi, một phiên tăng hơn 2% không phải lý do để tăng volume vào lệnh. Nếu đã có kế hoạch, hãy xác định trước mức lỗ tối đa chịu được cho lệnh ấy, rồi mới nhìn giá. Nếu chưa có kế hoạch, nhịp bật chỉ nên được xem như một bài học về cách nỗi sợ của người này trở thành giá của người kia. Đây là góc nhìn giáo dục của kênh, không phải lời khuyên mua hay bán.</p><section class=\"source\"><h3>Tham khảo</h3><p>Nhận định do When Lambo Vova tự viết dựa trên sự kiện và con số công khai. Không phải khuyến nghị mua bán hay dữ liệu giá hiện tại. Tham khảo các nguồn dưới đây, không viết lại bài của nguồn.</p><p><a href=\"https://www.cnbc.com/2026/12/02/gold-dollar-us-jobs-federal-reserve.html\" target=\"_blank\" rel=\"noopener\">CNBC (tin từ Reuters): Gold gains as soft jobs data eases higher-for-longer rates outlook, 2/12/2026 (số liệu ADP, giá vàng, bạc, lời ông Haberkorn và ông Gaffney; các phép trừ 4.000, 5% và 19.000 là của tôi)</a></p></section>", "source": "When Lambo Vova tự viết", "link": "", "note": "", "at": 1796266620000, "originalCommentary": true, "captext": "Hình ảnh minh họa", "image": "2-wlv35-vang.jpg"}, {"id": "khoi-ngoai-ban-rong-hdb-853-ty-2026-12-03", "title": "Khối ngoại bán ròng hơn 1.500 tỷ. Hơn một nửa nằm ở một mã. Bạn có nên hoảng?", "summary": "Phiên 2/12, VN-Index giảm 0,38% và khối ngoại bán ròng 1.509,87 tỷ đồng trên HOSE. Riêng HDB đã chiếm 853,14 tỷ đồng, chủ yếu là giao dịch thỏa thuận.", "imageAlt": "Minh họa vài thùng hàng rất nặng được khiêng ra khỏi sảnh chứng khoán lúc hoàng hôn, một nhà đầu tư đứng nhìn bảng điện đỏ, ngoài cửa là thành phố lên đèn", "category": "Nhận định", "body": "<p>Thấy dòng chữ \"khối ngoại bán ròng hơn 1.500 tỷ đồng\", tim mình thường đập nhanh hơn một nhịp. Tiền nước ngoài đang chạy, mình có nên chạy theo không?</p><p>Trước khi trả lời, hãy nhìn kỹ con số. Phiên 2/12, VN-Index giảm 6,33 điểm, tức 0,38%, xuống 1.669,74 điểm. Theo VTV, khối ngoại bán ròng 1.509,87 tỷ đồng trên sàn HOSE. Trong đó riêng HDB chiếm 853,14 tỷ đồng. Tiếp theo là STB 125,96 tỷ đồng, MSN 109,63 tỷ đồng và BSR 90,52 tỷ đồng. Tôi tự chia thử: 853 trên 1.510 là khoảng 56%. Đây là phép tính của tôi. Nghĩa là hơn một nửa số bán ròng nằm ở đúng một mã.</p><p>Bài của DNSE ghi thêm một chi tiết quan trọng: lượng bán ròng ở HDB chủ yếu là giao dịch thỏa thuận. Giao dịch thỏa thuận là khi hai bên tự thương lượng khối lượng lớn với nhau, không đi qua việc khớp lệnh từng chút trên bảng giá. Cũng theo DNSE, trên HOSE phiên này có 222,9 triệu cổ phiếu, trị giá 4.594,5 tỷ đồng, được giao dịch thỏa thuận, trên tổng giá trị giao dịch 13.726,9 tỷ đồng. Tôi tự chia: khoảng 33%. Đây cũng là phép tính của tôi.</p><p>Lưu ý nhỏ về số liệu: DNSE ghi tổng bán ròng của khối ngoại là hơn 1.400 tỷ đồng, còn VTV ghi 1.509,87 tỷ đồng trên HOSE. Hai nguồn có thể tính theo phạm vi khác nhau, nên bài này dùng số của VTV và chỉ dùng DNSE cho phần mô tả giao dịch thỏa thuận.</p><p>Còn bên mua thì sao? DNSE cho biết khối ngoại mua ròng nhiều nhất là VNM 58 tỷ đồng, VIC 48 tỷ đồng và TCB 39 tỷ đồng. Nhóm ngân hàng đồng loạt giảm, lấy đi khoảng 4,5 điểm của VN-Index theo DNSE, với VPB giảm 2,9%, TCB giảm 1,85%, VCB giảm gần 1,6%. Thanh khoản trên HOSE tăng khoảng 7,6% về giá trị so với phiên trước.</p><p>Điều tôi muốn nói là nỗi sợ thường đến từ một dòng tiêu đề. Còn sự thật thì nằm trong dòng thứ năm của bảng số liệu. Một con số tổng lớn có thể đến từ một giao dịch lớn, giữa hai bên mà mình không biết lý do, và chưa chắc là tin xấu về cả thị trường.</p><h2>Nhận định</h2><p>Tôi không nói khối ngoại bán là vô hại. Tôi chỉ nói đừng để một con số tổng quyết định thay mình. Quản trị vốn là chén thánh duy nhất, nên việc cần làm lúc thấy tin như vậy là mở lại kế hoạch của mình: mã mình giữ có nằm trong nhóm bị bán ròng không, mức lỗ tối đa của mình là bao nhiêu, volume vào lệnh của mình có đang quá tay không. Nếu câu trả lời của cả ba đều ổn, thì dòng tiêu đề chỉ là một dòng tiêu đề. Đây là góc nhìn giáo dục của kênh, không phải khuyến nghị đầu tư.</p><section class=\"source\"><h3>Tham khảo</h3><p>Nhận định do When Lambo Vova tự viết dựa trên sự kiện và con số công khai. Không phải khuyến nghị mua bán hay dữ liệu giá hiện tại. Tham khảo các nguồn dưới đây, không viết lại bài của nguồn.</p><p><a href=\"https://vtv.vn/vn-index-giam-hon-6-diem-10026120217024445.htm\" target=\"_blank\" rel=\"noopener\">VTV: VN-Index giảm hơn 6 điểm, của Văn Giáp, 2/12/2026 (số bán ròng 1.509,87 tỷ đồng, HDB 853,14 tỷ đồng và các mã khác)</a></p><p><a href=\"https://www.dnse.com.vn/senses/tin-tuc/chung-khoan-ngay-212-vn-index-giam-6-diem-35307750\" target=\"_blank\" rel=\"noopener\">DNSE: Chứng khoán ngày 2/12, VN-Index giảm 6 điểm (giao dịch thỏa thuận, nhóm ngân hàng, mua ròng). Các tỷ lệ 56% và 33% là phép chia của tôi</a></p></section>", "source": "When Lambo Vova tự viết", "link": "", "note": "", "at": 1796266560000, "originalCommentary": true, "captext": "Hình ảnh minh họa", "image": "3-wlv35-khoi-ngoai.jpg"}, {"id": "warren-buffett-qua-doi-muoi-bai-hoc-2026-12-02", "title": "Warren Buffett qua đời ở tuổi 96: người thầy đã dạy hàng triệu người bớt sợ khi đầu tư", "summary": "Berkshire Hathaway thông báo ông Warren Buffett ra đi thanh thản ngày 1/12/2026 giờ Mỹ, công bố lúc 18:01 giờ New York, tức 6:01 sáng 2/12/2026 giờ Việt Nam. Ông từng được chính người kế nhiệm gọi là \"nhà đầu tư vĩ đại nhất mọi thời đại\". Nhưng với người đầu tư nhỏ, ông còn là người duy nhất dám nói thẳng điều mà ai cũng sợ nói ra.", "imageAlt": "Minh họa chiếc ghế gỗ trống, bàn nhỏ có kính đọc sách và cuốn sổ dưới gốc cây cổ thụ bên hồ lúc hoàng hôn", "category": "Chứng khoán thế giới", "body": "<h2>Điều mà người đầu tư nào cũng cần, và ít ai nói thật</h2><p>Bạn có nhớ cái đêm nhìn tài khoản đỏ rực, nằm xuống mà mắt cứ mở trân trân? Bạn có nhớ lần chịu không nổi, bán đúng đáy, sáng hôm sau giá bật ngược lại? Hoặc lần thấy ai cũng khoe lời, bạn lao vào mua đúng đỉnh, rồi đứng nhìn nó rơi?</p><p>Điều đau nhất không phải là con số lỗ. Đó là cảm giác tự trách: \"sao mình ngu thế\". Nhưng thực ra bạn không ngu. Bạn đang sợ mất tiền, đang sốt ruột muốn thấy lời ngay, và đang bị đám đông kéo đi. Thứ người đầu tư cần nhất không phải một mã cổ phiếu \"chắc ăn\". Đó là một người đủ uy tín để nói: bình tĩnh lại, cái này ai cũng từng trải qua, và có cách đi qua nó.</p><p>Hơn sáu mươi năm, ông Warren Buffett đã làm đúng việc đó, bằng những lá thư giản dị gửi cổ đông và bằng chính cách ông sống.</p><h2>Một cuộc đời lặng lẽ đóng lại</h2><p>Theo thông báo của Berkshire Hathaway, ông qua đời ngày 1/12/2026 giờ Mỹ, ở tuổi 96, ra đi \"peacefully\", nghĩa là thanh thản. Thông báo được công bố lúc 18:01 giờ New York ngày 1/12, tức 6:01 sáng ngày 2/12/2026 giờ Việt Nam. Theo Fortune, ông trao vị trí CEO cho ông Greg Abel từ ngày 1/1 năm nay và rời ghế chủ tịch vào tháng 9, khi con trai Howard Buffett kế nhiệm. Ông Abel gọi ông là \"nhà đầu tư vĩ đại nhất mọi thời đại\". Theo AP, ông đã tặng ít nhất 66 tỷ USD cổ phiếu cho từ thiện.</p><p>Một người đứng ở đỉnh của thế giới tài chính, rồi tự tay bàn giao, và cho đi phần lớn thứ mình có. Đó cũng là một bài học, không cần trích dẫn.</p><h2>Những bài học ông để lại</h2><p>Dưới đây là mười câu thường được nhắc nhất khi người ta nói về ông. Mỗi câu kèm nỗi đau mà nó chạm tới. Phần nào có nguồn gốc kiểm được trong thư cổ đông hoặc bài viết của ông thì ghi rõ nguồn. Phần nào chưa tìm được nguồn gốc chính xác thì chỉ ghi là \"lời khuyên thường được gắn với Buffett\".</p><p><strong>1. Đừng để mất vốn.</strong> Ý này thường được gắn với Buffett dưới dạng \"quy tắc số 1 là đừng để mất tiền, quy tắc số 2 là đừng quên quy tắc số 1\". Chưa tìm thấy nguồn gốc đúng từng chữ, nên đây là lời khuyên thường được gắn với ông. Ý của nó rất đời thường: mất 50% rồi thì phải lời 100% mới về lại chỗ cũ. Nó chạm vào nỗi sợ mất tiền.</p><p><strong>2. Giá là thứ bạn trả, giá trị là thứ bạn nhận được.</strong> Trong thư cổ đông năm 2008, ông nhắc lại lời thầy Benjamin Graham. Bạn trả tiền mua một cái bánh, còn cái bánh ngon hay không là chuyện khác. Giá trên màn hình nhảy mỗi phút, giá trị thì không nhảy theo.</p><p><strong>3. Thà mua một công ty tuyệt vời ở mức giá hợp lý còn hơn một công ty bình thường ở mức giá quá hời.</strong> Thư cổ đông năm 1989. Món hời nhìn rẻ mà dở, rốt cuộc vẫn là món dở. Nó chạm vào cơn thèm \"mua rẻ\".</p><p><strong>4. Hãy sợ hãi khi người khác tham lam, và tham lam khi người khác sợ hãi.</strong> Bài viết của ông trên New York Times ngày 16/10/2008. Khi cả lớp cùng chạy một hướng, dừng lại hỏi \"mình chạy vì gì\" cần can đảm hơn chạy theo. Nó chạm vào nỗi đau mua đỉnh bán đáy. Đây là nhận định về tâm lý đám đông, không phải khuyến nghị mua bán.</p><p><strong>5. Nếu không sẵn sàng giữ một cổ phiếu mười năm, đừng nghĩ đến chuyện giữ nó mười phút.</strong> Thư cổ đông năm 1996. Như trồng cây: nhổ lên xem rễ mỗi ngày thì cây không lớn nổi. Nó chạm vào sự sốt ruột.</p><p><strong>6. Mua thứ mình không cần, rồi sẽ phải bán thứ mình cần.</strong> Lời khuyên thường được gắn với Buffett, chưa tìm thấy nguồn gốc chính xác. Ý: tiêu theo cơn thích, rồi đến lúc phải bán thứ thật sự quan trọng.</p><p><strong>7. Đừng tiết kiệm phần còn lại sau khi tiêu, hãy tiêu phần còn lại sau khi tiết kiệm.</strong> Lời khuyên thường được gắn với Buffett, chưa tìm thấy nguồn gốc chính xác. Ý: cất phần dành cho tương lai trước, rồi mới tiêu.</p><p><strong>8. Có bóng mát hôm nay vì ai đó đã trồng cây từ rất lâu trước.</strong> Lời khuyên thường được gắn với Buffett, chưa tìm thấy nguồn gốc chính xác. Ý: thứ tốt đẹp cần thời gian và người chịu làm khi chưa thấy quả.</p><p><strong>9. Chỉ khi thủy triều rút bạn mới biết ai đang bơi mà không mặc gì.</strong> Thư cổ đông năm 2001. Lúc biển lặng, ai cũng trông giỏi. Khi biển rút, người vay quá nhiều mới lộ ra. Nó nhắc về cái giá của đòn bẩy.</p><p><strong>10. Khoản đầu tư tốt nhất là đầu tư vào chính mình.</strong> Ông nói trong phỏng vấn với Yahoo Finance (CNBC dẫn lại). Học thêm, rèn khả năng giao tiếp, giữ sức khỏe: thứ này không ai lấy được khỏi bạn, kể cả khi thị trường xuống.</p><h2>Nhận định</h2><p>Có người nghĩ Buffett để lại một công thức làm giàu. Vova nghĩ ông để lại thứ khó hơn: sự bình tĩnh. Ông không hứa bạn sẽ không bao giờ thấy tài khoản đỏ. Ông chỉ cho thấy rằng người đi được lâu là người học cách đi cùng nỗi sợ, thay vì để nó cầm lái.</p><p>Và có lẽ bài học lớn nhất nằm ở cách ông kết thúc: giàu nhất nhì thế giới mà vẫn cho đi phần lớn, bàn giao khi còn minh mẫn, ra đi thanh thản. Tiền chỉ là công cụ. Cách ta đối xử với nỗi sợ của chính mình mới định hình cả hành trình.</p><p>Đây là bài tin tức và nhận định, không phải lời khuyên mua bán.</p><p><strong>Nguồn:</strong> thông báo của Berkshire Hathaway (BusinessWire, 1/12/2026); AP; Fortune; The Guardian; thư cổ đông Berkshire 1989, 1996, 2001, 2008 (berkshirehathaway.com); Warren Buffett, \"Buy American. I Am.\", The New York Times, 16/10/2008; phỏng vấn Yahoo Finance (CNBC dẫn lại).</p>", "source": "When Lambo Vova tự viết", "link": "", "note": "", "at": 1796209920000, "originalCommentary": true, "captext": "Hình ảnh minh họa", "image": "1-wlv33-buffett.jpg"}, {"id": "san-deribit-sap-dung-luc-gia-roi-2026-12-02", "title": "Sàn sập đúng lúc giá rơi. Lệnh cắt lỗ của bạn nằm ở đâu?", "summary": "Ngày 20/11, sàn quyền chọn Deribit dừng hai lần giữa lúc Bitcoin giảm mạnh. Một quỹ ước tính mất khoảng 13 điểm phần trăm chỉ vì không kịp chỉnh lệnh.", "imageAlt": "Minh họa một nhà giao dịch ngồi trong đêm trước ba màn hình đứng im với vòng tròn đang tải, phía sau cửa kính là những cây nến đỏ", "category": "Nhận định", "body": "<p>Có một nỗi sợ ít ai nói ra khi giao dịch. Không phải sợ giá giảm. Mà là sợ lúc giá giảm nhanh nhất, mình bấm mà không ra lệnh.</p><p>Chuyện này vừa xảy ra thật. Ngày 20/11, sàn quyền chọn Bitcoin Deribit, thuộc Coinbase, bị dừng hai lần. Theo bản báo cáo sau sự cố do chính Deribit đăng, lần dừng đầu bắt đầu lúc 16 giờ 09 giờ UTC và 25 phút sau mới chạy lại. Đến 19 giờ 13 phút, sàn dừng lần hai, phải khởi động lại hệ thống lõi và đồng bộ lại cơ sở dữ liệu. Khoảng 21 giờ 30 phút khách mới giao dịch được trở lại với giới hạn tạm thời, và đến 22 giờ 21 phút mọi sản phẩm phái sinh mới trở lại hoàn toàn. Trong lúc khởi động lại, khách không vào được giao dịch, cũng không xem được số dư. Deribit cho biết sơ bộ nguyên nhân là hệ thống nhắn tin nội bộ bị quá tải, không phải vụ tấn công.</p><p>Người chịu thiệt nặng nhất mà tôi đọc được là Hilbert Group, công ty quản lý quỹ của Thụy Điển niêm yết trên Nasdaq First North. Theo thông cáo ngày 30/11 của chính công ty, quỹ BTC Basis+ của họ cần liên tục chỉnh vị thế phòng hộ khi giá Bitcoin thay đổi. Đúng lúc giá giảm mạnh thì Deribit mất kết nối, nên họ không chỉnh được. Họ ước tính quỹ này giảm khoảng 16,5% trong tháng 11, trong đó khoảng 13 điểm phần trăm là do sự cố. Hilbert nói đã đóng toàn bộ vị thế quyền chọn trên Deribit, ngừng giao dịch ở đó và gửi yêu cầu bồi thường đầy đủ. Bản báo cáo của Deribit mình đọc thì xin lỗi khách, nhưng không nhắc đến chuyện bồi thường.</p><p>Hãy thử tự tính một phép đơn giản. Quỹ mất 16,5% thì để về lại mức cũ phải tăng thêm khoảng 19,8%. Đây là phép tính của tôi, không phải số của Hilbert. Nghĩa là một lần không bấm được lệnh có thể đòi mình trả lại bằng nhiều tháng đi làm lại từ đầu. Và điều khó chịu nhất là Hilbert nói chiến lược không sai. Họ sai ở chỗ tin rằng sàn luôn mở đúng lúc họ cần.</p><p>Tôi nghĩ nhiều người trong chúng ta đang chung một niềm tin thầm lặng ấy. Đặt cắt lỗ xong là yên tâm. Nhưng cắt lỗ chỉ là lời hứa của một hệ thống. Hệ thống ấy chạy trên máy chủ, mà máy chủ thì hay quá tải đúng lúc cả thị trường cùng đổ vào bấm. Lòng tham khiến ta quên điều này khi lời. Nỗi sợ nhắc ta nhớ nó, nhưng thường là quá muộn.</p><h2>Nhận định</h2><p>Quản trị vốn là chén thánh duy nhất, và phần khó nhất của nó là chuẩn bị cho lúc mọi thứ trục trặc, chứ không phải lúc mọi thứ trơn tru. Tôi chia sẻ ba câu hỏi tự kiểm tra, không phải lời khuyên đầu tư. Một: volume vào lệnh của mình có nhỏ đến mức, nếu không thoát được trong vài giờ, tài khoản vẫn sống không? Hai: nếu sàn chính dừng, mình có kênh thứ hai để đóng hoặc phòng hộ vị thế không? Ba: mình có đang để toàn bộ tiền và toàn bộ vị thế ở một nơi không? Rủi ro lớn nhất đôi khi không nằm trên biểu đồ giá. Nó nằm ở cái nút mà mình tưởng lúc nào cũng bấm được.</p><section class=\"source\"><h3>Tham khảo</h3><p>Nhận định do When Lambo Vova tự viết dựa trên sự kiện và con số công khai. Không phải khuyến nghị mua bán hay dữ liệu giá hiện tại. Tham khảo các nguồn dưới đây, không viết lại bài của nguồn.</p><p><a href=\"https://www.hilbert.group/press-releases/hilbert-group-update-deribit-outage-hits-one-strategy-all-other-strategies-positive\" target=\"_blank\" rel=\"noopener\">Hilbert Group: thông cáo ngày 30/11/2026 về sự cố Deribit và quỹ BTC Basis+ (số 16,5% và 13 điểm phần trăm là ước tính của công ty, chưa kiểm toán)</a></p><p><a href=\"https://insights.deribit.com/exchange-updates/a-postmortem-of-our-november-20-2026-derivatives-trading-outage/\" target=\"_blank\" rel=\"noopener\">Deribit Insights: báo cáo sau sự cố ngày 20/11/2026 (giờ dừng, giờ khôi phục, nguyên nhân sơ bộ)</a></p></section>", "source": "When Lambo Vova tự viết", "link": "", "note": "", "at": 1796180280000, "originalCommentary": true, "captext": "Hình ảnh minh họa", "image": "1-wlv32-san-sap.jpg"}, {"id": "thang-may-ai-xuong-roi-len-2026-12-02", "title": "Thang máy xuống rồi lại lên. Bạn đang đứng ở tầng nào?", "summary": "Cổ phiếu AI bật mạnh ngày 1/12, S&P 500 có phiên tăng thứ ba liên tiếp. Nhưng Nvidia vẫn còn thấp hơn đỉnh tháng 10 khoảng 34%.", "imageAlt": "Minh họa một người đứng trong thang máy kính đang đi lên giữa thành phố những tòa nhà hình chip lúc hoàng hôn, tay bám chặt thanh vịn", "category": "Nhận định", "body": "<p>Có những ngày thị trường xanh mà lòng mình không yên. Hôm 1/12 là một ngày như vậy. Cổ phiếu AI bật lên sau một tháng 11 đau đớn, và ai chưa kịp mua lại bắt đầu thấy ngứa tay.</p><p>Theo Reuters, ba chỉ số chính của Mỹ đều đóng cửa tăng. S&P 500 tăng 0,81% lên 7.404,20 điểm, phiên tăng thứ ba liên tiếp. Nasdaq tăng 1,31% lên 24.800,05 điểm. Dow Jones tăng 0,22% lên 50.935,33 điểm. Cổ phiếu Nvidia tăng 2,8%, còn chỉ số chip PHLX nhảy 4,7% trong một phiên. Reuters ghi nhận đợt giảm hồi tháng 11 liên quan đến lo ngại về vòng quay vốn giữa các công ty AI, một cuộc khủng hoảng lãnh đạo tại Nvidia và việc đảng Dân chủ thắng lớn trong bầu cử giữa kỳ.</p><p>Ông Thomas Martin, giám đốc danh mục ở GLOBALT Investments, nói với Reuters: \"Thang máy đi xuống, rồi lại đi lên.\" Ông cho rằng người ta muốn nắm giữ những cổ phiếu này vì tin tức cơ bản vẫn tốt. BlackRock Investment Institute thì nâng khuyến nghị cổ phiếu Mỹ lên \"overweight\", nghĩa là nên giữ nhiều hơn mức trung bình, trong triển vọng 2027, sau khi đợt giảm cổ phiếu công nghệ được họ xem là cơ hội mua.</p><p>Nhưng có một con số mà tôi cứ nhìn mãi. Dù tăng 2,8%, Nvidia vẫn còn thấp hơn mức đóng cửa kỷ lục hồi tháng 10 khoảng 34%, theo Reuters. Tôi tự tính thử: từ mức thấp hơn đỉnh 34%, cổ phiếu phải tăng thêm khoảng 51,5% mới về lại đỉnh. Đây là phép tính của tôi, không phải số của Reuters. Một phiên xanh đẹp mắt nghe rất sướng, nhưng nó mới lấy lại một phần rất nhỏ của quãng đường đã mất.</p><p>Còn một chi tiết nữa đáng để ý. Reuters cho biết khối lượng giao dịch hôm đó khá nhẹ, 18,8 tỷ cổ phiếu, thấp hơn mức trung bình 20,1 tỷ của 20 phiên trước. Và bối cảnh vĩ mô vẫn căng. Theo The Motley Fool, thị trường đang định giá Fed tăng lãi suất 0,25 điểm phần trăm ngày 9/12, lợi suất trái phiếu kho bạc Mỹ kỳ hạn 10 năm ở mức 4,93%, và dữ liệu việc làm hôm thứ Sáu sẽ cho thêm manh mối. Nghĩa là phiên tăng này diễn ra khi nhiều câu hỏi lớn vẫn chưa có đáp án.</p><h2>Nhận định</h2><p>Thang máy đi xuống thì ai cũng thấy sợ. Thang máy đi lên mới là lúc cảm xúc nguy hiểm hơn, vì lúc ấy ta sợ lỡ chuyến và dễ vào lệnh to hơn mức mình chịu được. Quản trị vốn là chén thánh duy nhất, và nó nhắc tôi hỏi ngược lại một câu: nếu mình vào hôm nay mà thang máy quay xuống lần nữa, mức lỗ tối đa của mình là bao nhiêu và volume vào lệnh của mình có chịu nổi không? Một phiên hồi đẹp không phải là tín hiệu để tăng volume. Nó chỉ là một phiên hồi. Đây là góc nhìn giáo dục của kênh, không phải lời khuyên mua hay bán.</p><section class=\"source\"><h3>Tham khảo</h3><p>Nhận định do When Lambo Vova tự viết dựa trên sự kiện và con số công khai. Không phải khuyến nghị mua bán hay dữ liệu giá hiện tại. Tham khảo các nguồn dưới đây, không viết lại bài của nguồn.</p><p><a href=\"https://www.streetinsider.com/General+News/Wall+St+ends+higher+as+bruised+AI+trade+steadies/27416694.html\" target=\"_blank\" rel=\"noopener\">Reuters (đăng lại trên StreetInsider): Wall St ends higher as bruised AI trade steadies, 1/12/2026, của Noel Randewich và Shashwat Chauhan</a></p><p><a href=\"https://www.fool.com/coverage/stock-market-today/2026/12/01/stock-market-today-dec-1-stocks-roar-back-after-a-brutal-november-is-wall-street-setting-up-for-a-december-rally/\" target=\"_blank\" rel=\"noopener\">The Motley Fool: Stock Market Today, Dec. 1 (lãi suất, lợi suất trái phiếu, dữ liệu việc làm)</a></p></section>", "source": "When Lambo Vova tự viết", "link": "", "note": "", "at": 1796180220000, "originalCommentary": true, "captext": "Hình ảnh minh họa", "image": "2-wlv32-thang-may.jpg"}, {"id": "vn-index-bat-23-diem-hai-ma-2026-12-02", "title": "VN-Index bật 23 điểm, hơn một nửa nhờ hai mã. Thị trường hồi hay chỉ hai mã hồi?", "summary": "Phiên 1/12, VN-Index tăng 1,42% lên 1.676,07 điểm. Nhưng VIC và VHM một mình đã kéo khoảng 13 điểm của mức tăng ấy.", "imageAlt": "Minh họa một nhà đầu tư nhìn lên bảng điện xanh trong sảnh chứng khoán, nơi hai cột nến rất cao vượt hẳn hàng cột thấp, vẻ mặt đầy suy nghĩ", "category": "Nhận định", "body": "<p>Mở app thấy VN-Index xanh rực, lòng mình thường nhẹ đi một nhịp. Rồi ngay sau đó là một câu hỏi quen thuộc: giờ mua đuổi có kịp không?</p><p>Phiên 1/12, VN-Index tăng 23,43 điểm, tức 1,42%, lên 1.676,07 điểm, theo báo cáo của DNSE và Vietnam News. Chỉ số VN30 tăng 23,95 điểm lên 1.785,42 điểm. Trên sàn HoSE có 168 mã tăng và 134 mã giảm. Cú bật được kéo bởi nhóm ngân hàng sau khi tổ chức xếp hạng Moody's điều chỉnh xếp hạng tích cực cho 13 ngân hàng Việt Nam, trong đó nâng hạng tám ngân hàng. Techcombank tăng 6,14%, Sacombank tăng 4,23%, còn SSB và PCB cùng tăng trần.</p><p>Nhưng hãy nhìn vào cái gì đã kéo chỉ số. Theo Vietnam News, VIC và VHM của Vingroup cộng lại đóng góp khoảng 13 điểm. DNSE ghi riêng VIC tăng 3,04% lên 237.000 đồng một cổ phiếu và đóng góp hơn 11 điểm. Tôi tự tính thử: 13 trên 23,43 là khoảng 55%. Nghĩa là hơn một nửa mức tăng của chỉ số đến từ hai cổ phiếu. Đây là phép tính của tôi.</p><p>Điều này làm tôi nhớ lại một nhận xét. Một chuyên viên phân tích của Vietcap, theo Vietnam News, cho rằng mức tăng mạnh chủ yếu đến từ nhóm vốn hóa lớn, và nó chưa tạo được sự hưng phấn lan rộng. Dòng tiền vẫn thận trọng. Tổng hợp của VietVance về các công ty chứng khoán cũng cùng giọng ấy. BSC nói có 11 trên 18 ngành tăng nhưng chưa đủ để khẳng định nhịp điều chỉnh đã kết thúc. SSI cho rằng chỉ số cần vượt vùng 1.680 đến 1.705 điểm và đứng vững ở đó thì xu hướng ngắn hạn mới rõ hơn, còn vùng 1.630 đến 1.640 là hỗ trợ cần theo dõi. TVS thì kỳ vọng chỉ số có thể hướng tới 1.700 điểm trong vài phiên tới. Cũng là một phiên, nhưng mỗi nơi đọc ra một cách.</p><p>Cảm xúc ở đây rất thật. Khi chỉ số xanh, ta tưởng cả thị trường đồng lòng. Nhưng đồng lòng nghĩa là nhiều mã cùng đi lên, còn hôm ấy bức tranh nghiêng hẳn về vài mã lớn. Ai nắm một rổ mã nhỏ có thể vẫn thấy tài khoản chẳng xanh bằng con số trên màn hình. Cảm giác bị bỏ lại ấy nặng nề hơn cả khi chỉ số đỏ.</p><h2>Nhận định</h2><p>Một chỉ số là con số trung bình, và đôi khi trung bình che mất người cầm trịch. Điều tôi muốn rút ra là hãy tách hai câu hỏi: thị trường có hồi không, và tài khoản của mình có hồi không. Quản trị vốn là chén thánh duy nhất, nên khi thấy chỉ số bật mạnh nhờ vài mã, tôi sẽ không tăng volume vào lệnh chỉ vì sợ lỡ nhịp. Tôi chờ xem dòng tiền có lan sang nhiều mã hơn và thanh khoản có đủ dày không, rồi mới tính tiếp mức lỗ tối đa của từng lệnh. Đây là góc nhìn giáo dục của kênh, không phải khuyến nghị đầu tư.</p><section class=\"source\"><h3>Tham khảo</h3><p>Nhận định do When Lambo Vova tự viết dựa trên sự kiện và con số công khai. Không phải khuyến nghị mua bán hay dữ liệu giá hiện tại. Tham khảo các nguồn dưới đây, không viết lại bài của nguồn.</p><p><a href=\"https://vietnamnews.vn/economy/1805560/market-rebounds-on-large-cap-stocks.html\" target=\"_blank\" rel=\"noopener\">Vietnam News (BIZHUB/VNS): Market rebounds on large-cap stocks, 2/12/2026</a></p><p><a href=\"https://www.dnse.com.vn/senses/tin-tuc/chung-khoan-ngay-12-vn-index-bat-tang-23-diem-35307328\" target=\"_blank\" rel=\"noopener\">DNSE: Chứng khoán ngày 1/12, VN-Index bật tăng 23 điểm (số liệu phiên và mức đóng góp của VIC)</a></p><p><a href=\"https://vietvance.com/en/posts/vietnam-stock-index-rebounds-toward-1700-10730\" target=\"_blank\" rel=\"noopener\">VietVance: VN-Index Gains 23.43 Points, Nears 1,700 (tổng hợp nhận định của SSI, BSC, TVS, SHS)</a></p></section>", "source": "When Lambo Vova tự viết", "link": "", "note": "", "at": 1796180160000, "originalCommentary": true, "captext": "Hình ảnh minh họa", "image": "3-wlv32-hai-thap.jpg"}, {"id": "chi-so-do-nhieu-ma-xanh-2026-12-01", "title": "Chỉ số đỏ mà 187 mã vẫn xanh. Hôm qua ai đúng?", "summary": "VN-Index mất điểm nhưng phần lớn cổ phiếu tăng giá. Cái khó chịu không nằm ở con số, mà ở cảm giác không biết nên tin màn hình nào.", "imageAlt": "Minh họa một người đứng giữa hai bảng điện tử, một bảng đỏ một bảng xanh, không biết nên nhìn bảng nào", "category": "Nhận định", "body": "<p>Có một kiểu khó chịu rất riêng khi mở bảng điện cuối phiên. Chỉ số chung màu đỏ, mà danh mục của mình lại xanh. Hoặc ngược lại, cả thị trường reo mừng mà tài khoản mình lặng im. Ta nhìn con số chung để hiểu thị trường, rồi bất giác lấy nó chấm điểm cho chính mình. Khi hai thứ lệch nhau, ta không biết nên vui hay nên lo.</p><p>Phiên 30/11 là một phiên như vậy. VN-Index giảm 1,26 điểm, đóng cửa ở 1.652,64 điểm. Nghe như một ngày xấu. Nhưng cùng lúc, 187 mã tăng giá so với 136 mã giảm giá. Rổ VN30 của các mã lớn nhất lại tăng 7,94 điểm lên 1.761,47 điểm. Thanh khoản sàn HOSE gần 10.800 tỷ đồng. Khối ngoại bán ròng gần 700 tỷ đồng trên toàn thị trường, trong đó riêng VIC bị bán hơn 229 tỷ đồng và mất 2,13%, một mình kéo chỉ số xuống 7,9 điểm.</p><p>Nghĩa là sao? Một vài mã rất lớn đi xuống đã kéo con số chung đi xuống, trong khi phần đông cổ phiếu đi lên. Chỉ số là một phép bình quân có trọng số. Mã càng lớn, giọng nói càng to. Nó không đếm xem hôm qua có bao nhiêu tài khoản vui, bao nhiêu tài khoản buồn. Nó chỉ nói giá của nhóm lớn nhất đã dịch chuyển thế nào.</p><p>Điều đánh vào cảm xúc là ta thường đọc chỉ số như đọc bảng điểm của chính mình. Chỉ số đỏ, ta thấy mình thua, dù danh mục có thể đang xanh. Chỉ số xanh, ta thấy mình đúng, dù có thể mình đang lỗ. Chấm điểm bản thân bằng một con số không chứa mình ở trong là cách nhanh nhất để mất bình tĩnh vô cớ.</p><p>Tôi không nói chỉ số vô dụng. Chỉ số là thời tiết. Nói hôm qua trời mưa là đúng, nhưng việc bạn có ướt hay không còn tùy bạn đứng ở đâu. Muốn biết mình ướt không, phải nhìn danh mục của mình: mã nào, giá vốn bao nhiêu, volume vào lệnh ra sao. Hai câu hỏi ấy nằm ở hai bảng khác nhau, và chỉ một bảng quyết định tiền của bạn.</p><p>Khối ngoại bán ròng gần 700 tỷ cũng vậy. Nghe to, nhưng phần lớn dồn vào một vài mã lớn. Đọc dòng tiền là để biết đám đông đang làm gì, không phải để mặc định họ biết điều mình không biết.</p><h2>Nhận định</h2><p>Chỉ số kể câu chuyện của nhóm lớn nhất, còn tài khoản kể câu chuyện của riêng mình. Quản trị vốn là chén thánh duy nhất. Với tôi, đọc chỉ số xong thì quay về bảng của mình: vốn thế nào, volume vào lệnh có còn đúng kế hoạch không, mức lỗ tối đa ở đâu. Đừng để một con số bình quân quyết định tâm trạng của một tài khoản cụ thể.</p><section class=\"source\"><h3>Tham khảo</h3><p>Nhận định do When Lambo Vova tự viết dựa trên sự kiện và con số công khai. Không phải khuyến nghị mua bán hay dữ liệu giá hiện tại. Tham khảo bài gốc dưới đây, không viết lại bài của nguồn.</p><p><a href=\"https://en.vietstock.vn/2026/11/benchmark-indices-fall-on-stronger-selling-force-36-647638.htm\" target=\"_blank\" rel=\"noopener\">Vietstock: Benchmark indices fall on stronger selling force (30/11)</a></p></section>", "source": "When Lambo Vova tự viết", "link": "", "note": "", "at": 1796095800000, "originalCommentary": true, "captext": "Hình ảnh minh họa", "image": "1-wlv31-hai-bang-dien.jpg"}, {"id": "strategy-bi-msci-loai-2026-12-01", "title": "Cỗ máy không bao giờ bán vừa bị xóa khỏi danh sách. Bạn đang tin vào điều gì?", "summary": "MSCI loại Strategy khỏi các chỉ số toàn cầu. Tin này đau không phải vì con số, mà vì nó chạm vào niềm tin mà nhiều người từng coi là chắc nhất.", "imageAlt": "Minh họa một cỗ máy khổng lồ đang được nhấc ra khỏi dây chuyền, đám đông nhỏ bên dưới ngước nhìn lo lắng", "category": "Nhận định", "body": "<p>Trong crypto có một niềm tin được nhắc đi nhắc lại: cứ có Strategy thì còn người mua. Công ty ấy gom Bitcoin qua mọi mùa, lên hay xuống vẫn mua. Với nhiều người, hình ảnh ấy giống một chiếc phao. Giá có lặn, vẫn còn một cỗ máy không bao giờ bán ở phía dưới.</p><p>Sáng nay chiếc phao ấy bị chạm vào. MSCI, tổ chức xây dựng các chỉ số mà hàng nghìn quỹ đầu tư trên thế giới mô phỏng theo, đã xác nhận loại Strategy khỏi các chỉ số toàn cầu. Quyết định có hiệu lực sau phiên đóng cửa 30/11. Cùng bị loại có Metaplanet của Nhật và Upexi, còn Sharplink nằm trong danh sách theo dõi. JPMorgan từng ước tính việc loại Strategy có thể kéo theo khoảng 2,8 tỷ USD bán ra từ các quỹ mô phỏng chỉ số. Bitcoin sáng nay quanh 59.000 USD, sau khi có lúc thủm 56.000 USD tuần trước.</p><p>Phía Strategy phản đối quyết định, và họ cũng đưa một con số để trấn an: các quỹ gắn với MSCI chỉ nắm khoảng 13 triệu cổ phiếu, tức 3,1% số cổ phiếu đang lưu hành, chưa bằng khối lượng giao dịch một phiên. Cả hai phía đều đưa con số thật. Chỉ là mỗi bên chọn con số phục vụ câu chuyện của mình.</p><p>Điều đáng sợ không nằm ở 2,8 tỷ USD. Nó nằm ở chỗ niềm tin của nhiều người không đặt vào Bitcoin, mà đặt vào một cái tên. Khi cái tên ấy bị đưa ra khỏi danh sách, họ không biết mình còn tin vào đâu. Mua vì người khác mua là cách nhanh nhất để mất phương hướng khi người ấy ngừng mua.</p><p>Cũng cần nói công bằng. Bị loại khỏi chỉ số là chuyện cơ cấu: quỹ mô phỏng buộc bán vì danh sách thay đổi, không phải vì họ phán xét Bitcoin hay phán xét công ty. Nhưng thị trường không phân biệt bán vì cơ cấu hay bán vì hoảng loạn. Giá chỉ biết có thêm lệnh bán.</p><p>Với người đang giữ Bitcoin, câu hỏi hôm nay không phải Strategy còn mua được không. Câu hỏi là niềm tin của mình đặt ở đâu. Nếu đặt ở câu chuyện cỗ máy không bao giờ bán, mình cần biết câu chuyện ấy có thể sai, và nếu nó sai thì volume vào lệnh hiện tại có cho mình đủ bình tĩnh để nhìn tiếp không.</p><h2>Nhận định</h2><p>Niềm tin mượn từ một cái tên lớn là niềm tin không có chìa khóa. Quản trị vốn là chén thánh duy nhất. Với tôi, đọc tin này là để hiểu vì sao đám đông rung, rồi quay lại kế hoạch của mình: vốn bao nhiêu, volume vào lệnh ra sao, mức lỗ tối đa ở đâu. Cỗ máy có thể ngừng mua. Kế hoạch của mình thì không được phép ngừng.</p><section class=\"source\"><h3>Tham khảo</h3><p>Nhận định do When Lambo Vova tự viết dựa trên sự kiện và con số công khai. Không phải khuyến nghị mua bán hay dữ liệu giá hiện tại. Tham khảo bài gốc dưới đây, không viết lại bài của nguồn.</p><p><a href=\"https://cointelegraph.com/news/msci-confirms-strategys-removal-from-indexes-end-november\" target=\"_blank\" rel=\"noopener\">Cointelegraph: MSCI confirms Strategy removal from indexes at end of November</a></p><p><a href=\"https://www.chosun.com/english/market-money-en/2026/12/01/FKZDNUWEK5B2DNORYSMW42GB54/\" target=\"_blank\" rel=\"noopener\">Chosun: Bitcoin Hovers Near $59,000 as Strategy MSCI Exclusion Weighs on Sentiment</a></p></section>", "source": "When Lambo Vova tự viết", "link": "", "note": "", "at": 1796095740000, "originalCommentary": true, "captext": "Hình ảnh minh họa", "image": "2-wlv31-co-may-bi-nhac.jpg"}, {"id": "fed-chac-chan-100-phan-tram-2026-12-01", "title": "100% chắc chắn Fed sẽ tăng lãi. Con số ấy có làm bạn bớt sợ không?", "summary": "Thị trường định giá khả năng Fed tăng lãi ngày 9/12 ở mức tuyệt đối. Nhưng 100% là xác suất của hôm nay, không phải lời hứa của tuần sau.", "imageAlt": "Minh họa một người cầm tờ giấy ghi con số một trăm phần trăm mà bàn tay vẫn run, đứng trước tòa nhà ngân hàng trung ương", "category": "Nhận định", "body": "<p>Có một kiểu yên tâm hiếm hoi khi đọc tin tài chính: thấy con số 100%. Giữa một thế giới toàn có thể và chưa chắc, 100% nghe như được ai đó hứa trước. Cuối cùng cũng có một chuyện mình không phải đoán.</p><p>Đó là con số thị trường đang gán cho quyết định lãi suất của Fed ngày 9/12 tới. Theo giá hợp đồng tương lai mà công cụ FedWatch của CME ghi nhận, xác suất Fed tăng lãi suất là 100%: 95,9% cho mức tăng 0,25 điểm phần trăm, 4,1% cho mức 0,5 điểm. Lãi suất chính hiện ở 3,75% đến 4%. Lý do nằm ở lạm phát: chỉ số PCE lõi, thước đo Fed ưa dùng, đã lên 3,3% trong tháng 10 từ mức 3% hồi tháng 7. Kinh tế Mỹ tăng trưởng tốt, thất nghiệp giữ quanh 4%, nên nhiều quan chức Fed muốn tận dụng lúc này để dập lạm phát.</p><p>Nhưng hãy đọc chậm lại. 100% không phải lời hứa của Fed. Đó là giá của những hợp đồng tương lai tại thời điểm hôm nay. Nó nói đám đông đang đặt cược thế nào, không nói ngày 9/12 chắc chắn xảy ra điều gì. Lịch sử đầy những lần thị trường chắc như đinh rồi Fed làm khác. Khi đó người bị đau không phải Fed.</p><p>Một lớp nữa đáng nghĩ hơn. Khi cả thị trường đã chắc chắn, tin tức thường đã nằm sẵn trong giá. Nghĩa là ngay cả khi dự đoán đúng, phản ứng của giá cũng có thể chẳng giống điều ta tưởng. Người mua vì đã biết trước tin thường bối rối nhất khi tin thành sự thật mà tài khoản không như mong đợi.</p><p>Và ngay trong giới phân tích cũng không đồng thuận. Kinh tế trưởng RSM Joe Brusuelas dự báo Fed sẽ đảo ngược toàn bộ 0,75 điểm phần trăm đã cắt giảm cuối năm ngoái trong các cuộc họp tới. Còn Robin Brooks của Brookings cảnh báo thẳng rằng chiến dịch siết chặt này là sai lầm nghiêm trọng và suy thoái khó tránh. Người giỏi nhất cũng đang nhìn cùng một dữ liệu ra hai kết luận trái ngược.</p><p>Vậy người cầm tài khoản nhỏ làm gì với con số 100%? Tôi nghĩ là dùng nó để chuẩn bị, không phải để an tâm. Chuẩn bị nghĩa là viết ra trước: nếu Fed tăng lãi và giá giảm, mình làm gì; nếu Fed tăng lãi mà giá tăng, mình làm gì; nếu Fed không tăng, mình làm gì. Có ba câu trả lời rồi thì tin nào về mình cũng chỉ là thực thi kế hoạch.</p><h2>Nhận định</h2><p>Sự chắc chắn của đám đông không trừ đi rủi ro, nó chỉ trả rủi ro sang một chỗ khó nhìn hơn. Quản trị vốn là chén thánh duy nhất. Với tôi, con số 100% là tín hiệu để kiểm tra lại volume vào lệnh và mức lỗ tối đa trước ngày 9/12, chứ không phải lý do để buông lái. Tin đã được định giá có thể không đẩy giá đi xa. Nhưng nó vẫn đủ sức đẩy cảm xúc của người chưa chuẩn bị đi rất xa.</p><section class=\"source\"><h3>Tham khảo</h3><p>Nhận định do When Lambo Vova tự viết dựa trên sự kiện và con số công khai. Không phải khuyến nghị mua bán hay dữ liệu giá hiện tại. Tham khảo bài gốc dưới đây, không viết lại bài của nguồn.</p><p><a href=\"https://www.cfodive.com/news/odds-fed-hike-benchmark-rate-dec9-100-futures-traders-inflation/875916/\" target=\"_blank\" rel=\"noopener\">CFO Dive: Odds Fed will hike benchmark rate on Dec. 9 are 100%</a></p></section>", "source": "When Lambo Vova tự viết", "link": "", "note": "", "at": 1796095680000, "originalCommentary": true, "captext": "Hình ảnh minh họa", "image": "3-wlv31-to-giay-100.jpg"}, {"id": "etf-rut-5-ty-usd-so-that-cam-xuc-2026-11-30", "title": "ETF Bitcoin mất hơn 5 tỷ USD trong một tháng. Bạn đang đọc con số, hay đang đọc nỗi sợ của mình?", "summary": "Tám ngày liên tiếp tiền rời khỏi ETF Bitcoin. Con số ấy nói điều đã xảy ra. Nó không nói điều sắp xảy ra với tài khoản của bạn.", "imageAlt": "Minh họa một người ngồi một mình nhìn điện thoại buổi sáng, phía ngoài cửa sổ là đám đông cùng bước đi một hướng", "category": "Nhận định", "body": "<p>Có một kiểu sợ rất riêng khi đọc tin xấu vào sáng thứ Hai. Tuần mới chưa bắt đầu, màn hình chưa mở, mà trong đầu đã thấy tài khoản đỏ. Sáng nay nhiều người đang ở đúng chỗ đó.</p><p>Yahoo Finance dẫn số liệu cho thấy các quỹ ETF Bitcoin giao ngay tại Mỹ mất hơn 5 tỷ USD trong tháng 11, tháng rút tiền lớn nhất trong gần ba năm tồn tại của chúng. Riêng phiên thứ Sáu tuần trước có thêm 389 triệu USD rời đi, và đó là ngày thứ tám liên tiếp bị rút ròng. Bitcoin kết thúc tuần quanh 58.500 USD sáng Chủ nhật, sau nhiều lần bật lên gần 60.000 USD rồi bị bán xuống trở lại. Tối nay theo giờ Mỹ là phiên chốt tháng 11.</p><p>Bối cảnh làm tin này nặng hơn con số. Lợi suất trái phiếu Mỹ đang cao khiến kênh an toàn trở nên hấp dẫn. Thị trường đang kỳ vọng gần như chắc chắn rằng Fed sẽ nâng lãi suất thêm 0,25 điểm phần trăm vào ngày 9/12, theo dữ liệu CME FedWatch được Yahoo Finance trích dẫn. Khi kênh an toàn trả lãi ngày càng tốt, tiền rời tài sản rủi ro là phản ứng rất bình thường.</p><p>Nhưng điều đánh thẳng vào cảm xúc không phải 5 tỷ USD. Với tài khoản cá nhân, con số đó quá lớn để thành hình. Cái làm ta sợ là cụm tám ngày liên tiếp. Não ta yêu chuỗi. Thấy đỏ tám ngày, ta mặc định ngày thứ chín cũng đỏ. Nghe báo đếm chuỗi rút tiền, ta tưởng mình đang đọc kết luận. Thực ra mình chỉ đang đọc phần đã xảy ra.</p><p>Tôi không biết Bitcoin sẽ đi đâu tuần này, và tôi tin không ai biết chắc. Một dòng tiền rời quỹ nói về hành vi của đám đông trong quá khứ. Nó không hứa gì về tương lai. Có tháng rút mạnh rồi tháng sau quay đầu, cũng có tháng rút mạnh rồi tháng sau rút tiếp. Dùng con số ấy để tham khảo tâm lý chung là một chuyện. Dùng nó để quyết định tài khoản của mình là chuyện khác.</p><p>Câu hỏi có ích sáng nay không phải Bitcoin tăng hay giảm. Câu hỏi là nếu giá giảm thêm 10 phần trăm nữa, volume vào lệnh của mình có cho phép mình ngủ ngon không. Nếu câu trả lời là không, vấn đề nằm ở kế hoạch từ đầu, không phải ở tin sáng nay.</p><h2>Nhận định</h2><p>Tin xấu là nguyên liệu. Nỗi sợ là món ta tự chế từ nguyên liệu đó. Quản trị vốn là chén thánh duy nhất. Với tôi, đọc tin là để biết đám đông đang cảm thấy gì, rồi quay về kiểm tra kế hoạch của mình: vốn thế nào, volume vào lệnh ra sao, mức lỗ tối đa ở đâu. Báo chí đếm chuỗi thua giúp ta. Nó không đếm giùm ta khả năng chịu đựng.</p><section class=\"source\"><h3>Tham khảo</h3><p>Nhận định do When Lambo Vova tự viết dựa trên sự kiện và con số công khai. Không phải khuyến nghị mua bán hay dữ liệu giá hiện tại. Tham khảo bài gốc dưới đây, không viết lại bài của nguồn.</p><p><a href=\"https://finance.yahoo.com/markets/crypto/articles/bitcoin-etfs-see-worst-month-022754575.html\" target=\"_blank\" rel=\"noopener\">Yahoo Finance: Bitcoin ETFs See Worst Month Since Launch With Over $5B In Outflows</a></p><p><a href=\"https://finance.biggo.com/news/279b1409-c317-49db-9bf1-d6a5318d4065\" target=\"_blank\" rel=\"noopener\">BigGo Finance: Bitcoin Stuck Below $59K as Traders Brace for Make-or-Break Monthly Close</a></p></section>", "source": "When Lambo Vova tự viết", "link": "", "note": "", "at": 1796009400000, "originalCommentary": true, "captext": "Hình ảnh minh họa", "image": "5-wlv30-etf.jpg"}, {"id": "phien-xanh-cuoi-tuan-goi-day-2026-11-30", "title": "217 mã xanh phiên cuối tuần. Đủ để gọi đáy chưa?", "summary": "Sau hai tuần đỏ, một phiên xanh cùng tiền ngoại quay lại mua khiến nhiều người muốn tuyên bố đáy. Cơn ngứa ấy đáng sợ hơn cả tuần giảm.", "imageAlt": "Minh họa một người đứng trên bờ vực sương mù nhìn xuống một mầm xanh nhỏ dưới đáy sâu", "category": "Nhận định", "body": "<p>Cảm giác sau một tuần đỏ là mệt. Không phải mệt vì tiền, mà mệt vì ngày nào cũng mở bảng ra rồi thở dài. Đến phiên thứ Sáu thấy xanh trở lại, người ta không chỉ mừng. Người ta muốn tin một điều gì đó.</p><p>Nhìn lại con số cho tỉnh. VN-Index vừa trải qua tuần thứ hai giảm liên tiếp, mất 34,89 điểm và đóng cửa thứ Sáu ở 1.653,9 điểm. Trong tuần, khối ngoại bán ròng mạnh, có phiên họ bán hơn 390 tỉ đồng. Nhưng phiên cuối tuần lại là một ngày khác: chỉ số tăng 24,22 điểm, 217 mã xanh so với 93 mã đỏ trên HOSE, và khối ngoại quay lại mua ròng 650 tỉ đồng. Đó là số liệu tổng hợp của bbw.vn trước giờ giao dịch sáng nay.</p><p>Lúc này một cơn ngứa rất quen xuất hiện. Cơn ngứa gọi đáy. Gọi đúng thì mình là người đầu tiên, người khôn nhất trong nhóm chat. Gọi hụt thì thôi, tuần sau gọi tiếp, chẳng ai nhớ. Nói thật, cơn ngứa ấy phần lớn là chuyện của cái tôi. Tài khoản không được cộng tiền vì mình gọi đúng đáy. Tài khoản chỉ tăng khi mình có kế hoạch.</p><p>Một phiên xanh là một mẩu dữ liệu, không phải lời cam kết. Trong chính tuần qua, tiền ngoại đã đổi hướng chỉ trong vài phiên. Bản nhận định của bbw.vn cũng viết thẳng rằng nhịp hồi cuối tuần chưa đủ xác nhận một nền tích lũy mới, và thanh khoản bình quân tuần vẫn giảm. Một phiên không vẽ nên cái đáy, cũng chẳng phá nát cái đáy. Nó chỉ nói rằng thứ Sáu tuần rồi, người bán tạm ngừng ép giá.</p><p>Tôi thấy nhiều người hỏi sai câu hỏi. Họ hỏi có phải đáy chưa, vì muốn một câu trả lời có hoặc không. Câu nên hỏi là nếu tuần này mình tham gia mà thị trường rơi tiếp, mình định làm gì. Có câu trả lời rồi thì mua hay đợi đều được. Không có, thì gọi đáy đúng cũng thua, vì đến nhịp rung đầu tiên mình sẽ bán ngay dưới chân người khác.</p><h2>Nhận định</h2><p>Đáy là chuyện nhìn lại mới thấy rõ, còn tài khoản là chuyện phải lo trước. Quản trị vốn là chén thánh duy nhất. Nếu muốn tham gia nhịp hồi, hãy tính volume vào lệnh từ khoản lỗ mình chịu được, rồi mới tính điểm vào. Gọi đáy cho vui cũng được, miễn đừng để cái tôi cầm tay lái thay mình.</p><section class=\"source\"><h3>Tham khảo</h3><p>Nhận định do When Lambo Vova tự viết dựa trên sự kiện và con số công khai. Không phải khuyến nghị mua bán hay dữ liệu giá hiện tại. Tham khảo bài gốc dưới đây, không viết lại bài của nguồn.</p><p><a href=\"https://bbw.vn/truoc-gio-giao-dich-3011-nhip-hoi-vnindex-sau-tuan-mat-3489-diem-61862.html\" target=\"_blank\" rel=\"noopener\">bbw.vn: Trước giờ giao dịch 30.11, nhịp hồi VN-Index sau tuần mất gần 35 điểm</a></p></section>", "source": "When Lambo Vova tự viết", "link": "", "note": "", "at": 1796008800000, "originalCommentary": true, "captext": "Hình ảnh minh họa", "image": "6-wlv30-bottom.jpg"}, {"id": "vang-tang-lai-nguoi-chua-mua-thay-tiec-2026-11-30", "title": "Vàng lại gần 3.700 USD. Người chưa mua thấy tiếc, người đang giữ thấy sợ.", "summary": "Giá vàng bật lại nhờ lực mua châu Á, và hai đám đông đang đau ở hai phía đối diện. Cả hai đau vì cùng một lý do.", "imageAlt": "Minh họa một người ở quầy vàng cầm thỏi vàng nhỏ trên tay, nửa mặt bình thản nửa mặt lo lắng", "category": "Nhận định", "body": "<p>Vàng có một sức mạnh kỳ lạ. Nó tăng thì người chưa mua thấy tiếc. Nó tăng tiếp thì người vừa mua lại thấy sợ. Một thứ được mua để ngủ ngon mà khiến hai phía cùng mất ngủ.</p><p>FXStreet ghi nhận giá vàng thế giới quanh 3.690 USD mỗi ounce trong phiên châu Á sáng nay, tiếp nối nhịp hồi nhờ nhu cầu trang sức và mua lẻ từ Ấn Độ, Malaysia và Trung Quốc. Trong nước, SJC niêm yết 131 đến 136 triệu đồng mỗi lượng chiều mua vào và bán ra, theo VietnamPlus. Nhà phân tích Zain Vawda của Audacity Capital nói với FXStreet rằng nhịp này giống mua đóng vị thế bán hơn là đổi xu hướng, vì Fed vẫn đang nâng lãi suất, lợi suất thực còn cao và USD gần đỉnh nhiều tháng. Ông cho rằng các nhịp hồi về vùng 3.750 đến 3.800 USD có thể gặp người bán quay lại.</p><p>Hai đám đông lúc nãy nhìn cùng một đường giá. Đám chưa mua tự trừng phạt mình bằng câu hỏi giá mình mua được khi nó còn rẻ hơn. Đám đã mua tự dọa mình bằng câu hỏi lỡ đây là đỉnh thì sao. Cả hai cùng mắc một lỗi. Họ để đường giá hôm nay quyết định cảm xúc hôm nay.</p><p>Vàng trong tay người Việt mình phần lớn là tấm chắn. Tấm chắn thì để đó, thỉnh thoảng biết nó còn đó là được. Không ai ngày nào cũng đem tấm chắn ra hỏi giá. Khi ta bắt đầu so giá vàng từng sáng, vàng không còn là tấm chắn nữa. Nó đã trở thành một vị thế cần quản trị như mọi vị thế khác.</p><p>Tôi không bàn chuyện vàng lên hay xuống, vì ngay cả nhà phân tích trên FXStreet cũng chỉ đang đặt câu hỏi về xu hướng chứ không chắc chắn. Điều đáng nói là người mua vì tin đồn thường bán vì hoảng loạn. Người mua vì một lý do đã nghĩ kỹ thì giá nhảy cũng ngủ được. Nếu vàng trong kế hoạch của bạn là phần giữ yên tâm, hãy quyết định nó từ trước: mua khi nào, mua bao nhiêu, cầm bao lâu. Đừng để một cây nến quyết thay.</p><h2>Nhận định</h2><p>Tiếc nuối và sợ hãi là hai tên của cùng một căn bệnh: mình để thị trường cầm remote cảm xúc của mình. Quản trị vốn là chén thánh duy nhất. Với tôi, ngay cả vàng cũng cần volume vào lệnh, cần lý do nắm giữ và khoảng chịu được nếu nó quay đầu. Mua để ngủ ngon thì đừng thức đêm nhìn giá. Còn nếu thức đêm nhìn giá, hãy thừa nhận mình đang trade, và trade thì phải có kế hoạch.</p><section class=\"source\"><h3>Tham khảo</h3><p>Nhận định do When Lambo Vova tự viết dựa trên sự kiện và con số công khai. Không phải khuyến nghị mua bán hay dữ liệu giá hiện tại. Tham khảo bài gốc dưới đây, không viết lại bài của nguồn.</p><p><a href=\"https://www.fxstreet.com/news/gold-rises-to-near-3-700-on-renewed-buying-interest-202611300128\" target=\"_blank\" rel=\"noopener\">FXStreet: Gold rises to near $3,700 on renewed buying interest</a></p><p><a href=\"https://www.vietnamplus.vn/gia-vang-ngay-3011-bang-gia-tai-cac-cong-ty-vang-bac-da-quy-trong-nuoc-post1151320.vnp\" target=\"_blank\" rel=\"noopener\">VietnamPlus: Giá vàng ngày 30/11</a></p></section>", "source": "When Lambo Vova tự viết", "link": "", "note": "", "at": 1796008200000, "originalCommentary": true, "captext": "Hình ảnh minh họa", "image": "7-wlv30-gold.jpg"}, {"id": "dat-stop-roi-sao-van-lo-hon-2026-11-29", "title": "Đã đặt cắt lỗ rồi. Sao vẫn mất nhiều hơn mình tính?", "summary": "Ta đặt một mức giá để thấy yên tâm. Nhưng điều cần hiểu là lệnh sẽ làm gì khi giá chạm tới đó.", "imageAlt": "Minh họa nhà đầu tư suy nghĩ về sự khác nhau giữa kế hoạch cắt lỗ và giá khớp thực tế", "category": "Nhận định", "body": "<p>Có một kiểu yên tâm rất dễ có sau khi đặt cắt lỗ. Mình đã tính rồi, sai thì mất chừng ấy thôi. Thế là có thể đóng màn hình, làm việc khác, không phải nhìn từng cây nến nữa. Cảm giác ấy dễ hiểu. Ai cũng muốn biết trước cái giá phải trả nếu mình đoán sai.</p><p>Nhưng mức giá ta nhập và mức giá lệnh thật sự khớp có thể khác nhau. Trong tài liệu về cổ phiếu Mỹ, Investor.gov giải thích rằng khi chạm mức kích hoạt, lệnh stop trở thành lệnh thị trường. Nó tìm giao dịch ở mức giá đang có, chứ không hứa sẽ bán đúng con số mình vừa nhập.</p><p>Thử đặt một ví dụ giả định, không phải giá của mã nào. Ta mua 100 đơn vị ở giá 100 đồng, đặt stop tại 95 đồng. Ta tính nếu bán được đúng 95 thì mất 500 đồng, chưa kể phí. Nhưng nếu lệnh được kích hoạt mà giá khớp bình quân chỉ là 93 đồng, khoản lỗ thành 700 đồng. Cùng một kế hoạch ban đầu, số tiền mất đã khác.</p><p>Đây không phải lời khẳng định lệnh stop luôn khớp xấu. Giá khớp phụ thuộc diễn biến giá và lượng mua bán đang có khi lệnh thực hiện. Điều quan trọng là đừng coi mức kích hoạt như một lời cam kết. Một con số trên màn hình chỉ có ích khi mình biết nó điều khiển việc gì.</p><p>Vậy dùng stop-limit có hết lo không? Khi kích hoạt, loại lệnh này trở thành lệnh giới hạn. Trong ví dụ giả định, đặt mức kích hoạt 95 và giới hạn bán 94 nghĩa là lệnh chỉ bán ở 94 hoặc tốt hơn. Nhưng nếu không có giao dịch phù hợp, lệnh có thể chưa khớp. Mình kiểm soát điều kiện giá, đổi lại phải chấp nhận khả năng chưa thoát được vị thế.</p><p>Tôi nghĩ chỗ dễ làm ta chủ quan là nghe tên cắt lỗ rồi mặc định khoản lỗ đã được khóa lại. Đến khi kết quả khác dự tính, ta vừa mất tiền vừa thấy như mình bị phản bội. Thực ra có thể ngay từ đầu mình đã mong lệnh làm một việc mà nó không bảo đảm.</p><p>Trước khi dùng một loại lệnh, cần đọc đúng cơ chế ở nơi mình giao dịch: dùng giá nào để kích hoạt, sau đó gửi loại lệnh gì, có giới hạn nào khi thị trường biến động. Tài liệu cổ phiếu Mỹ không thay cho quy định của sàn crypto hay công ty chứng khoán Việt Nam. Tên giống nhau chưa có nghĩa mọi điều kiện đều giống nhau.</p><h2>Nhận định</h2><p>Cắt lỗ là một phần của kế hoạch, không phải phép miễn rủi ro. Quản trị vốn là chén thánh duy nhất. Với tôi, tính volume vào lệnh phải đi cùng câu hỏi: nếu giá khớp tệ hơn dự tính, khoản mất ấy còn chịu được không? Đặt lệnh để bớt phụ thuộc cảm xúc là điều có ích. Hiểu đúng giới hạn của lệnh mới giúp sự yên tâm ấy có cơ sở.</p><section class=\"source\"><h3>Tham khảo</h3><p>Nhận định và ví dụ giả định do When Lambo Vova tự viết. Không phải khuyến nghị mua bán hay dữ liệu giá hiện tại. Tham khảo khái niệm trong tài liệu giáo dục nhà đầu tư dưới đây, không viết lại bài của nguồn.</p><p><a href=\"https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins-15\" target=\"_blank\" rel=\"noopener\">Investor.gov: Stop, Stop-Limit, and Trailing Stop Orders</a></p><p><a href=\"https://www.investor.gov/introduction-investing/investing-basics/how-stock-markets-work/executing-order\" target=\"_blank\" rel=\"noopener\">Investor.gov: Executing an Order</a></p></section>", "source": "When Lambo Vova tự viết", "link": "", "note": "", "at": 1795920900000, "originalCommentary": true, "captext": "Hình ảnh minh họa", "image": "2-wlv29-stop.jpg"}, {"id": "giu-nhieu-ma-chua-chac-an-tam-2026-11-29", "title": "Giữ nhiều mã rồi. Sao vẫn thấy cả tài khoản cùng rơi?", "summary": "Mở tài khoản thấy nhiều dòng khác nhau, ta dễ nghĩ mình đã chia đều rủi ro. Nhưng những dòng ấy có thể đang cùng sợ một chuyện.", "imageAlt": "Minh họa những chiếc giỏ khác nhau đặt trên cùng một chiếc kệ, cùng chịu một điểm yếu", "category": "Nhận định", "body": "<p>Lúc mới mua một mã, ta sợ đặt hết hy vọng vào nó. Mua thêm vài mã nữa thì thấy nhẹ lòng hơn. Ít nhất mình không bỏ tất cả vào một chỗ. Nhưng rồi có phiên mở tài khoản, gần như dòng nào cũng đỏ. Ta ngạc nhiên vì đã chia tiền ra rồi mà cảm giác vẫn giống như đang giữ một khoản cược rất lớn.</p><p>Có thể mình đã chia tiền, nhưng chưa chia được điều khiến tiền gặp rủi ro. Nhiều doanh nghiệp khác tên vẫn có thể cùng phụ thuộc vào một ngành, một nhóm khách hàng hoặc một điều kiện kinh doanh. Nếu điều kiện ấy xấu đi, việc sở hữu nhiều tên không tự làm ảnh hưởng biến mất.</p><p>Thử một ví dụ giả định. Tài khoản có 100 triệu đồng, chia đều cho bốn mã. Nếu một mã giảm 20%, ba mã còn lại đứng giá, tổng tài khoản còn 95 triệu. Nhưng nếu cả bốn cùng giảm 20%, tài khoản còn 80 triệu. Vẫn bốn mã ấy, vẫn chia đều như trước, kết quả khác hẳn vì chúng đã biến động cùng nhau. Ví dụ chưa tính phí và thuế, không mô tả danh mục hay dự báo thị trường nào.</p><p>Trong hướng dẫn về phân bổ tài sản, Investor.gov nói cần nhìn cả việc chia giữa các nhóm tài sản lẫn bên trong từng nhóm. Một quỹ tập trung hẹp vào một ngành cũng không tự tạo ra sự phân tán như người mua có thể tưởng. Điều đáng đọc ở đây không phải công thức mua bao nhiêu mã, mà là câu hỏi mình đang phân tán cái gì.</p><p>Tôi nghĩ có lúc ta mua thêm chỉ để bớt lo, chứ chưa hiểu khoản mới sẽ thay đổi rủi ro thế nào. Thấy tài khoản dài hơn thì tưởng đã làm bài tập xong. Nhưng nếu lý do mua cả bốn mã đều là cùng một câu chuyện, mình cần biết điều gì xảy ra nếu câu chuyện đó không thành.</p><p>Một cách tự kiểm tra là thử viết nguyên nhân khiến từng khoản đầu tư có thể mất giá. Không cần câu chữ hay. Nếu ở nhiều dòng mình đều viết cùng một nguyên nhân, đó là điều cần tìm hiểu thêm. Đây chỉ là bước đặt câu hỏi, không phải phép đo đầy đủ, cũng không đủ để kết luận những khoản ấy chắc chắn sẽ lên xuống cùng lúc.</p><p>Phân tán rủi ro không có nghĩa sẽ không lỗ. Investor.gov cũng lưu ý cách này không bảo đảm tránh mất tiền khi thị trường đi xuống. Và thêm nhiều khoản đầu tư có thể kéo theo thêm chi phí. Đếm số mã dễ hơn đọc xem mình đang nắm gì, nhưng việc thứ hai mới giúp mình hiểu tài khoản.</p><h2>Nhận định</h2><p>Tôi không nghĩ câu trả lời nằm ở một con số mã áp dụng cho tất cả mọi người. Quản trị vốn là chén thánh duy nhất. Trước khi tăng volume vào lệnh, cần biết khoản mới làm tổng rủi ro thay đổi ra sao, thay vì chỉ làm danh sách dài thêm. Cảm giác đã chia đều không thay được việc hiểu những thứ mình đang cùng đặt hy vọng vào.</p><section class=\"source\"><h3>Tham khảo</h3><p>Nhận định và ví dụ giả định do When Lambo Vova tự viết. Không phải khuyến nghị mua bán hay dữ liệu giá hiện tại. Tham khảo khái niệm trong tài liệu giáo dục nhà đầu tư dưới đây, không viết lại bài của nguồn.</p><p><a href=\"https://www.investor.gov/additional-resources/general-resources/publications-research/info-sheets/beginners-guide-asset\" target=\"_blank\" rel=\"noopener\">Investor.gov: Asset Allocation, Diversification, and Rebalancing</a></p><p><a href=\"https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/characteristics-mutual-funds-exchange-traded-funds\" target=\"_blank\" rel=\"noopener\">Investor.gov: Characteristics of Mutual Funds and ETFs</a></p><p><a href=\"https://www.investor.gov/sites/investorgov/files/2024-01/A%20Guide%20for%20Teachers.pdf\" target=\"_blank\" rel=\"noopener\">Investor.gov: A Guide for Teachers</a></p></section>", "source": "When Lambo Vova tự viết", "link": "", "note": "", "at": 1795920840000, "originalCommentary": true, "captext": "Hình ảnh minh họa", "image": "3-wlv29-basket.jpg"}, {"id": "thang-bay-lenh-tai-khoan-van-am-2026-11-29", "title": "Thắng 7 trong 10 lệnh. Sao tài khoản vẫn âm?", "summary": "Đúng nhiều lần khiến ta thấy mình đang tiến bộ. Nhưng tài khoản không chỉ tính số lần đúng.", "imageAlt": "Minh họa nhà đầu tư kiểm lại nhật ký vì nhiều lần thắng nhỏ chưa bù được ít lần thua lớn", "category": "Nhận định", "body": "<p>Có những ngày nhìn lịch sử giao dịch, ta thấy mình cũng đâu có tệ. Lệnh xanh nhiều hơn lệnh đỏ. Phần lớn lần vào đều có lúc nghĩ đúng hướng. Vậy mà đến cuối tuần cộng lại, tài khoản vẫn ít tiền hơn. Cảm giác ấy rất khó chịu, vì điều mình tin về bản thân không khớp với số dư trước mắt.</p><p>Đếm số lệnh thắng không sai. Sai ở chỗ mong nó trả lời luôn câu hỏi mình có kiếm được tiền hay không. Một lần đúng có thể mang về rất ít. Một lần sai có thể lấy đi thành quả của nhiều lần trước. Nếu chỉ khoanh những lệnh xanh, ta đang bỏ qua phần quan trọng nhất của phép cộng.</p><p>Thử một ví dụ giả định với 10 lệnh đã đóng. Bảy lệnh, mỗi lệnh lãi 100.000 đồng, tổng lãi là 700.000 đồng. Ba lệnh còn lại, mỗi lệnh lỗ 300.000 đồng, tổng lỗ là 900.000 đồng. Tỷ lệ thắng là 70%, nhưng kết quả vẫn âm 200.000 đồng, chưa tính phí. Không có nghịch lý nào ở đây. Tiền mất trong các lệnh thua lớn hơn tiền kiếm được trong các lệnh thắng.</p><p>Ví dụ này không chứng minh tỷ lệ thắng cao là xấu, cũng không nói tỷ lệ thắng thấp mới giỏi. Nó chỉ cho thấy cần xem số tiền đi kèm mỗi kết quả. Bảy lệnh thắng ấy đã dùng bao nhiêu vốn? Ba lệnh thua có bị tăng volume vào lệnh vì muốn gỡ không? Nếu khoản tiền đặt vào mỗi lần khác nhau, đếm số lần càng không thể thay cho cộng lãi lỗ.</p><p>Phí cũng phải có mặt trong phép tính. Investor.gov nhắc rằng chi phí giao dịch và chi phí duy trì đầu tư đều có thể làm giảm kết quả. Với nhật ký thực tế, cần đọc biểu phí đúng nơi mình dùng, kiểm tra kết quả hiển thị đã trừ những gì, không tự lấy một mức phí chung áp cho mọi sản phẩm.</p><p>Tôi nghĩ phần khó nhất là chấp nhận một lệnh thua lớn có thể nói điều mình không muốn nghe. Ta thích nhớ bảy lần đoán đúng, còn ba lần sai thì gọi là xui, trượt tay hoặc do thị trường. Có thể từng lần đều có nguyên nhân riêng. Nhưng tiền đã mất vẫn phải được cộng đủ, kể cả khi lời giải thích nghe hợp lý.</p><p>Một nhóm 10 lệnh cũng chưa đủ để kết luận cách giao dịch sẽ có lãi lâu dài. Đó chỉ là ví dụ để thấy vì sao cần ghi nhật ký trung thực. Ghi cả lãi, lỗ, volume vào lệnh và chi phí sẽ giúp mình nhìn kết quả rõ hơn việc giữ lại vài ảnh chụp lệnh xanh. Tài khoản còn vị thế chưa đóng thì cũng phải tách phần ấy, tránh coi lợi nhuận tạm tính như tiền đã chốt.</p><h2>Nhận định</h2><p>Quản trị vốn là chén thánh duy nhất. Không phải vì nó làm mọi lệnh đều thắng, mà vì mình cần nhìn rõ một lần sai có thể lấy đi bao nhiêu. Với tôi, câu hỏi đáng giữ không phải hôm nay đúng được mấy lần, mà là sau tất cả lãi lỗ và chi phí, tài khoản còn gì và rủi ro nào vẫn đang mở. Cộng đủ con số có thể làm mình bớt tự hào một chút, nhưng giúp quyết định tiếp theo bớt dựa vào ảo tưởng.</p><section class=\"source\"><h3>Tham khảo</h3><p>Nhận định và ví dụ giả định do When Lambo Vova tự viết. Không phải khuyến nghị mua bán hay dữ liệu giá hiện tại. Tham khảo khái niệm trong tài liệu giáo dục nhà đầu tư dưới đây, không viết lại bài của nguồn.</p><p><a href=\"https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins/updated\" target=\"_blank\" rel=\"noopener\">Investor.gov: How Fees and Expenses Affect Your Investment Portfolio</a></p></section>", "source": "When Lambo Vova tự viết", "link": "", "note": "", "at": 1795920780000, "originalCommentary": true, "captext": "Hình ảnh minh họa", "image": "4-wlv29-win.jpg"}, {"id": "gia-xanh-sao-van-dau-2026-11-28", "category": "Nhận định", "title": "Giá xanh rồi. Sao mình vẫn thấy đau?", "summary": "Sau mấy phiên giảm, chỉ cần thấy giá tăng lại là ta đã nhẹ lòng. Nhưng nhẹ lòng và hết lỗ là hai chuyện khác nhau.", "body": "<p>Có lẽ ai từng giữ một khoản đầu tư đang lỗ cũng hiểu cảm giác chờ giá quay lại. Mỗi lần mở tài khoản là một lần tiếc, biết vậy hôm ấy đừng mua, biết vậy lúc lỗ ít mình chịu dừng. Đến khi có một phiên xanh, ta mừng vì cuối cùng cũng thấy hy vọng. Chỉ cần thêm vài phiên như thế, có khi sẽ lấy lại được số tiền cũ.</p><p>Nhưng thử tính một ví dụ giả định. Ta mua ở giá 100 đồng, giá giảm 20% thì còn 80 đồng. Sau đó tăng lại 10%, giá mới lên 88 đồng. So với lúc mua, vẫn thiếu 12 đồng, tức vẫn lỗ 12%. Lần giảm tính trên 100 đồng, còn lần tăng tính trên 80 đồng. Hai con số phần trăm không thể cứ cộng trừ với nhau.</p><p>Từ 80 đồng muốn quay về 100 đồng phải tăng 25%. Nếu giá đã giảm một nửa, từ 50 đồng phải tăng 100% mới về lại 100 đồng. Những con số này không nói thị trường sắp lên hay xuống. Chúng chỉ cho thấy khi khoản lỗ lớn dần, mức tăng cần có để lấy lại vốn cũng lớn hơn.</p><p>Tôi nghĩ khi đang tiếc tiền, ta rất dễ nhìn một nhịp tăng theo điều mình mong muốn. Giá tăng 10% thì có thể là tín hiệu tốt so với mốc đang so sánh, nhưng chưa chắc đã đủ để tài khoản hết lỗ. Chuyện mình từng mua ở giá nào cần được ghi lại để tính đúng kết quả, chứ không phải để tin rằng thị trường rồi sẽ phải quay về đúng giá ấy.</p><p>Trước khi nói đã gỡ được bao nhiêu, cần kiểm tra giá đang so với hôm qua hay với lúc mình mua. Với tài khoản, còn phải tính phí và tách phần tiền vừa nạp thêm. Tài khoản tăng vì mình chuyển tiền vào không có nghĩa khoản đầu tư đã có lãi. Biết rõ mình còn lỗ bao nhiêu có thể khó chịu, nhưng ít nhất quyết định tiếp theo không dựa trên một kết quả tính nhầm.</p><p>Mong lấy lại tiền là điều dễ hiểu. Nhưng nếu vì thế mà tăng volume vào lệnh cho nhanh về bờ, ta có thể làm khoản lỗ tiếp theo lớn hơn. Quản trị vốn là chén thánh duy nhất. Một phiên xanh chưa xóa được rủi ro, cũng chưa đủ để kết luận mình đã sửa được quyết định trước đó. Muốn đi tiếp thì trước hết phải biết tài khoản thật sự đang ở đâu.</p><section class=\"source\"><h3>Tham khảo</h3><p>Ví dụ do When Lambo Vova tự đặt, không phải giá thị trường. Kiểm tra: 100 × 0,8 × 1,1 = 88; 100 ÷ 80 − 1 = 25%; 100 ÷ 50 − 1 = 100%.</p></section>", "source": "When Lambo Vova tự viết", "link": "", "image": "1-wlv-recovery-original.jpg", "note": "", "at": 1795835280000, "originalCommentary": true, "captext": "Hình ảnh minh họa", "imageAlt": "Minh họa nhà đầu tư nhìn nhịp hồi giá sau khoản lỗ"}, {"id": "so-cham-chan-hop-dong-mo-2026-11-28", "category": "Nhận định", "title": "Thấy ai cũng lao vào, bạn có sợ mình lại chậm chân?", "summary": "Bỏ lỡ một nhịp tăng đã khó chịu. Thấy người khác nói chắc như đinh đóng cột lại càng khó đứng ngoài.", "body": "<p>Vừa bỏ lỡ một nhịp tăng, mở nhóm chat ra lại thấy người nói bắt được đáy, người bảo tiền lớn đang vào. Ta chưa hiểu rõ họ dựa vào đâu, nhưng đã bắt đầu nóng ruột. Lần trước mình đứng nhìn, lần này mà lại chậm thì tiếc. Có những quyết định vào lệnh bắt đầu từ cảm giác ấy, trước cả khi ta kịp kiểm tra dữ liệu.</p><p>Rồi có người đưa biểu đồ hợp đồng mở tăng mạnh. Một con số rõ ràng khiến nhận định nghe đáng tin hơn. Ta nghĩ có thêm người tham gia thì chắc giá còn lên. Nhưng hợp đồng mở, hay OI, đếm số hợp đồng tương lai còn mở, không phải số người sẽ có lãi. Một người có thể giữ nhiều hợp đồng, và mỗi hợp đồng đều có một bên mua, một bên bán.</p><p>Thử một ví dụ giả định: đang có 10 hợp đồng còn mở. Một bên đang giữ vị thế đóng một hợp đồng bằng giao dịch với người mới vào, còn phía đối ứng kia giữ nguyên vị thế. Giao dịch ấy được tính vào khối lượng giao dịch, nhưng số hợp đồng còn mở vẫn là 10. Có giao dịch diễn ra không có nghĩa OI phải tăng.</p><p>Khối lượng giao dịch đếm số hợp đồng được giao dịch trong một khoảng thời gian. OI đếm phần còn mở. Cả hai đều có ích, nhưng OI tăng không tự chứng minh rằng mọi người cùng tin giá sẽ lên. CME Group mô tả OI là một dữ liệu được dùng cùng các phân tích khác. Vấn đề không nằm ở việc xem OI, mà ở chỗ ta muốn một con số trả lời thay tất cả những điều còn chưa biết.</p><p>Tôi nghĩ trước khi tin một biểu đồ, cần biết đó là hợp đồng nào và dữ liệu được ghi lúc nào. Đang xem OI hay khối lượng giao dịch? Nhận định dựa trên dữ liệu ấy có thể sai trong trường hợp nào? Nếu chưa giải thích được mà đã muốn vào ngay, có lẽ cần nhìn lại xem mình đang hiểu cơ hội hay chỉ đang sợ người khác kiếm được tiền trước.</p><p>Bỏ lỡ một nhịp tăng có thể rất tiếc, nhưng sự tiếc nuối không giúp ta tính đúng rủi ro. Người đưa biểu đồ không chịu khoản lỗ thay mình, cũng không biết tài khoản mình chịu được bao nhiêu. Quản trị vốn và volume vào lệnh vẫn là việc phải tự tính. OI có thể hỗ trợ cách đọc thị trường, không phải lời bảo đảm cho lệnh tiếp theo.</p><section class=\"source\"><h3>Tham khảo</h3><p>Tham khảo định nghĩa OI và khối lượng giao dịch: CME Group. Ví dụ 10 hợp đồng và phần nhận định do When Lambo Vova tự viết.</p><p><a href=\"https://www.cmegroup.com/education/lessons/open-interest\" target=\"_blank\" rel=\"noopener\">CME Group: Open Interest</a></p><p><a href=\"https://www.cmegroup.com/education/courses/introduction-to-futures/what-is-volume\" target=\"_blank\" rel=\"noopener\">CME Group: What is Volume?</a></p></section>", "source": "When Lambo Vova tự viết", "link": "", "image": "2-wlv-fomo-original.jpg", "note": "", "at": 1795835220000, "originalCommentary": true, "captext": "Hình ảnh minh họa", "imageAlt": "Minh họa nỗi sợ bỏ lỡ khi đám đông chạy theo giá tăng"}, {"id": "muon-go-nhanh-khoan-vay-2026-11-28", "category": "Nhận định", "title": "Bạn chỉ muốn gỡ nhanh. Khoản vay thì không biết chờ.", "summary": "Có những lúc ta muốn gỡ một khoản lỗ, nhưng điều ta thật sự muốn là thôi trách chính mình.", "body": "<p>Sau một lần thua lỗ, có lẽ điều khó chịu nhất không chỉ là số tiền đã mất. Đó còn là cảm giác mình đã có thể làm khác đi. Ta nhớ lại lúc giá còn tốt, lúc khoản lỗ còn nhỏ, rồi tự hỏi vì sao khi ấy mình không chịu dừng lại. Càng nghĩ càng tiếc, càng tiếc lại càng muốn làm gì đó ngay để sửa sai.</p><p>Lúc này, một khoản vay có thể trông giống như cơ hội. Vốn nhiều hơn thì chỉ cần giá hồi một chút là gỡ được. Ta tự nhủ lần này sẽ cẩn thận, lấy lại số tiền cũ rồi thôi. Nhưng có khi điều đang thúc mình không phải là đã hiểu thị trường hơn, mà là chưa chịu được cảm giác vừa thua.</p><p>Thử nhìn vào một ví dụ giả định. Ta có 10 triệu đồng, vay thêm 10 triệu để nắm tài sản trị giá 20 triệu đồng. Khi giá giảm 10%, tài sản còn 18 triệu. Khoản nợ vẫn là 10 triệu, nên phần vốn của ta chỉ còn 8 triệu. Giá mới giảm 10% mà vốn của mình đã mất 20%, chưa kể lãi và phí.</p><p>Khoản nợ 10 triệu vẫn còn đó, dù ta tin rằng rồi giá sẽ quay lại. Có thể sau này giá thật sự hồi, nhưng trước lúc ấy ta còn đủ tiền để chờ không? Lãi vay vẫn phải trả. Nếu phải bổ sung tài sản, tiền sẽ lấy ở đâu? Nếu bị buộc bán, liệu ta còn được tự chọn lúc dừng lại?</p><p>Investor.gov cảnh báo rằng giao dịch ký quỹ có thể khiến người đầu tư mất nhiều hơn vốn ban đầu và bị công ty môi giới bán tài sản để trả khoản vay. Đây là cảnh báo trong tài liệu về thị trường Mỹ. Với tài khoản thực tế, điều kiện vay và xử lý tài sản phải xem ở đúng nơi mình giao dịch.</p><p>Tôi nghĩ điều cần nhìn lại không phải là ta đã đủ gan hay chưa. Khi đặt vào một khoản tiền vượt quá sức chịu đựng, việc sợ hãi không có gì khó hiểu. Chỉ bảo mình bình tĩnh sẽ không làm khoản nợ nhỏ đi. Có những lúc, điều ta cần là nhìn rõ mình đang gánh bao nhiêu rủi ro, thay vì cố chịu thêm để chứng minh dự đoán của mình đúng.</p><p>Trước khi vay thêm, tôi nghĩ có mấy chuyện phải tính ra được. Nếu giá giảm tiếp thì vốn còn bao nhiêu? Lãi và phí phải trả là bao nhiêu? Đến mức nào tài khoản có thể bị yêu cầu bổ sung tài sản hoặc bị bán? Nếu chưa trả lời được mà đã tăng volume vào lệnh, ta đang nhận thêm rủi ro khi chưa biết mình có chịu nổi hay không.</p><p>Quản trị vốn là chén thánh duy nhất. Với tôi, điều ấy bắt đầu từ việc không để nỗi tiếc nuối quyết định hộ volume vào lệnh. Với 10 triệu vốn trong ví dụ trên, vay thêm 10 triệu đã khiến cùng một mức giảm giá gây ra mức lỗ gấp đôi trên vốn của mình. Muốn gỡ là chuyện dễ hiểu. Nhưng trước khi tăng tiền vào lệnh, ta cần biết nếu tiếp tục sai thì mình sẽ mất bao nhiêu, và khoản mất ấy có còn nằm trong mức mình chấp nhận được không.</p><section class=\"source\"><h3>Tham khảo</h3><p>Tham khảo về rủi ro ký quỹ: Investor.gov. Số liệu trong bài là ví dụ giả định, chưa tính lãi và phí.</p><p><a href=\"https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins/leveraged-investing-strategies-know-risks-using-these-advanced-investment-tools\" target=\"_blank\" rel=\"noopener\">Investor.gov: rủi ro khi dùng đòn bẩy</a></p></section>", "source": "When Lambo Vova tự viết", "link": "", "image": "3-wlv-leverage-original.jpg", "note": "", "at": 1795835160000, "originalCommentary": true, "captext": "Hình ảnh minh họa", "imageAlt": "Minh họa áp lực khoản vay và thời gian"}];
let newsItems = null, newsError = false;
const NEWS_PAIRS = [[/bitcoin|\bbtc\b|etf/i, "BTC/USD"], [/ethereum|ether\b|\beth\b/i, "ETH/USD"], [/solana|\bsol\b/i, "SOL/USD"], [/\bxrp\b|ripple/i, "XRP/USD"], [/dogecoin|\bdoge\b/i, "DOGE/USD"], [/gold|vàng/i, "XAU/USD"], [/silver|bạc/i, "XAG/USD"], [/vn-index|vnindex|chứng khoán/i, "VN-Index"], [/oil|dầu|brent|wti/i, "Brent, WTI /USD"]];
function newsView(n) {
  const note = n; const title = n.title; const summary = n.summary || "";
  const pairs = NEWS_PAIRS.filter((p) => p[0].test(n.title + " " + (n.summary || ""))).map((p) => p[1]);
  return { title, summary, note: note && note.note, pairs };
}
function newsArticleHTML(n) {
  if(n.originalCommentary) {
    const time = new Date(n.at).toLocaleString("vi-VN", {day:"numeric",month:"long",year:"numeric"});
    return `<div class="article-grid" style="margin-top:36px"><div class="article"><span class="tag">Nhận định tự viết</span><h2 class="title">${esc(n.title)}</h2><p class="byline">When Lambo Vova · ${esc(time)}</p><p class="intro">${esc(n.summary)}</p>${n.image ? `<figure class="leadfig"><img class="lead" src="${esc(n.image)}" alt="${esc(n.imageAlt || "Minh họa")}"><figcaption>${esc(n.captext)}</figcaption></figure>` : ""}${n.body}<p class="source">Nội dung giáo dục, không phải khuyến nghị mua bán.</p><a class="back" href="#/tin-tuc">← Quay lại bài viết</a></div>${promoHTML()}</div>`;
  }

  const v = newsView(n);
  const time = new Date(n.at).toLocaleString("vi-VN", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const pairs = v.pairs.length ? `<p><strong>Cặp liên quan:</strong> ${v.pairs.map(esc).join(", ")}. <a href="#/bang-gia">Xem bảng giá</a></p>` : "";
  const note = `<h3>Nhận định</h3>` + (v.note || "Tin này chỉ để bạn nắm thông tin. Hãy xem giá phản ứng thế nào trước khi rút ra kết luận.").split(/\n\n+/).map(p => `<p>${esc(p)}</p>`).join("");
  return `<div class="article-grid" style="margin-top:36px"><div class="article"><span class="tag">Tin tức mới nhất · ${n.category ? esc(n.category) + " · " : ""}${esc(n.source)}</span><h2 class="title">${esc(v.title)}</h2><p class="byline">When Lambo Vova · ${esc(time)}</p><p class="intro">${esc(v.summary)}</p>${n.image ? `<figure class="leadfig"><img class="lead" src="${esc(n.image)}" alt="">${n.credit ? `<figcaption>${n.captext ? esc(n.captext) + " · " : ""}Ảnh: <a href="${esc(n.credit)}" target="_blank" rel="noopener">${esc(n.creditlabel || "Wikimedia Commons")}</a>${n.imageLicense ? ` · <a href="${esc(n.imageLicense)}" target="_blank" rel="noopener">Giấy phép ảnh</a>` : ""}</figcaption>` : ""}</figure>` : ""}${n.body || ""}${pairs}${note}<p class="source">Nội dung chỉ để tham khảo, không phải lời khuyên đầu tư.</p><p class="source" style="font-size:12px">Nguồn: ${esc(n.source)}.</p><a class="back" href="#/tin-tuc">← Quay lại Tin tức mới nhất</a></div>${promoHTML()}</div>`;
}

async function loadNews(force) {
  const fresh = force ? null : cacheGet("wlv_art_original39", 30 * 60 * 1000);
  if (fresh) { newsItems = fresh; newsError = false; if (currentRoute === "tin-tuc") renderNews(); return; }
  try {
    const r = await fetch("2-news-cathie29.json?t=" + Date.now());
    if (!r.ok) throw new Error("news " + r.status);
    const d = await r.json();
    newsItems = ORIGINAL_COMMENTARIES_28.concat(((d && d.items) ? d.items : []).filter(n => !ORIGINAL_COMMENTARIES_28.some(o => o.id === n.id)));
    newsItems.forEach(n => { if(n.id.endsWith("-2026-11-27")) n.image=n.image.replace(/^(\d+)-m27-/,(_,x)=>(Number(x)+12)+"-m27-"); });
    newsItems.forEach(n => { if(n.id === "chau-a-chot-phien-phan-hoa-2026-11-26") { const parts = n.body.split("\n"); parts[2] = "<p>Thị trường Hàn Quốc nhích lên sau mức thấp của phiên trước. Reuters ghi nhận KOSPI thu hẹp phần tăng sau khi ngân hàng trung ương tăng lãi suất và phát tín hiệu cứng rắn. Một nhịp hồi của chỉ số vì thế không có nghĩa sức ép chính sách đã biến mất.</p>"; n.body = parts.join("\n"); } });
    newsItems.forEach(n => { if(n.id === "hnx-ngung-giao-dich-hai-ngay-truoc-chuyen-hose-2026-11-24") { n.captext="Tòa nhà sở giao dịch chứng khoán, ảnh tư liệu minh họa việc chuyển sàn"; n.creditlabel="Wikimedia Commons"; } });
    newsError = false;
    cacheSet("wlv_art_original39", newsItems);
  } catch (e) {
    const stale = cacheGetStale("wlv_art_original39");
    if (stale) { newsItems = stale.data; newsError = false; }
    else newsError = true;
  }
  if (currentRoute === "tin-tuc") renderNews();
}
const NEWS_CATS = ["", "Crypto", "Chứng khoán thế giới", "Chứng khoán VN", "Forex", "Vàng Bạc"];
let newsCat = "";
window.setNewsCat = function (c) { newsCat = c; renderNews(); };
function renderNews() {
  const el = document.getElementById("news-auto");
  if (!el) return;
  if (newsError && !newsItems) { el.innerHTML = '<div class="note">Chưa tải được tin tự động. Trang tự thử lại sau ít phút.</div>'; return; }
  if (!newsItems) { el.innerHTML = '<p class="muted">Đang tải tin…</p>'; return; }
  if (!newsItems.length) { el.innerHTML = '<p class="muted">Chưa có tin mới trong lần cập nhật gần nhất.</p>'; return; }
  const list = newsItems.filter((n) => n.id && n.title);
  if (!list.length) { el.innerHTML = '<p class="muted">Chưa có bài mới. Quay lại sau ít phút.</p>'; return; }
  const catsEl = document.getElementById("news-cats");
  if (catsEl) {
    catsEl.innerHTML = NEWS_CATS.map((c) => {
      const active = c === newsCat;
      const label = c || "Tất cả";
      return `<button type="button" onclick="setNewsCat('${c.replace(/'/g, "\\'")}')" style="cursor:pointer;font:inherit;font-size:12.5px;padding:5px 13px;border-radius:999px;border:1px solid ${active ? "var(--accent)" : "currentColor"};background:${active ? "var(--accent)" : "transparent"};color:${active ? "#14100a" : "inherit"};opacity:${active ? "1" : ".7"}">${label}</button>`;
    }).join("");
  }
  const filtered = newsCat ? list.filter((n) => (n.category || "") === newsCat) : list;
  if (!filtered.length) { el.innerHTML = '<p class="muted">Chưa có bài ở mục này. Quay lại sau ít phút.</p>'; return; }
  el.innerHTML = filtered.map((n) => {
    const v = newsView(n);
    const time = new Date(n.at).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" });
    const cat = n.category ? `${esc(n.category)} · ` : "";
    const thumb = n.image ? `<img class="thumb" src="${esc(n.image)}" alt="" loading="lazy">` : "";
    return `<a class="article-item${n.image ? " has-thumb" : ""}" href="#/tin/${encodeURIComponent(n.id)}"><span class="idx">→</span>${thumb}<span><span class="tag">${cat}${esc(n.source)} · ${time}</span><h3>${esc(v.title)}</h3><p>${esc(v.summary.length > 170 ? v.summary.slice(0, 167).replace(/\s+\S*$/, "") + "..." : v.summary)}</p></span></a>`;
  }).join("");
}

/* ---------- Gold spot (XAU/USD) + USD/VND ---------- */
let goldSpot = null, goldFx = null, goldError = false;
async function loadGold() {
  const fresh = cacheGet("wlv_xau", 5 * 60 * 1000);
  if (fresh) { goldSpot = fresh.spot; goldFx = fresh.fx; goldError = false; }
  else if (Date.now() < backoffUntil) {
    const stale = cacheGetStale("wlv_xau");
    if (stale) { goldSpot = stale.data.spot; goldFx = stale.data.fx; goldError = false; }
  } else {
    try {
      const live = await loadLive();
      let spot = null, fx = null;
      if (live && live.xau && Date.now() - live.at < 45 * 60 * 1000) { spot = live.xau; fx = live.fx || null; if (live.xag && live.xag.price) goldXag = live.xag.price; }
      if (!spot) {
        spot = await fetchJSON("https://api.gold-api.com/price/XAU");
        try { const f = await fetchJSON("https://open.er-api.com/v6/latest/USD"); fx = f && f.rates ? f.rates.VND : null; } catch (e) { fx = null; }
      }
      if (!goldXag) { try { const ag = await fetchJSON("https://api.gold-api.com/price/XAG"); if (ag && ag.price) goldXag = ag.price; } catch (e) {} }
      goldSpot = { price: spot.price, at: spot.updatedAt ? new Date(spot.updatedAt).getTime() : Date.now() };
      goldFx = fx;
      goldError = false;
      cacheSet("wlv_xau", { spot: goldSpot, fx: goldFx });
    } catch (e) {
      const stale = cacheGetStale("wlv_xau");
      if (stale) { goldSpot = stale.data.spot; goldFx = stale.data.fx; goldError = false; }
      else { goldSpot = null; goldError = true; }
    }
  }
  if ((currentRoute === "vang" || currentRoute === "bang-gia")) renderGoldSpot();
}

function renderGoldSpot() {
  const el = document.getElementById("gold-spot");
  if (!el) return;
  if (goldError && !goldSpot) { el.innerHTML = '<div class="note">Chưa tải được giá vàng thế giới từ nguồn miễn phí. Trang tự thử lại sau ít phút.</div>'; return; }
  if (!goldSpot) { el.innerHTML = '<p class="muted">Đang tải giá vàng thế giới…</p>'; return; }
  const OZ_PER_LUONG = 1.20565; // 1 lượng (cây) = 37,5 g = 1,20565 oz troy
  const usdOz = goldSpot.price;
  const usdLuong = usdOz * OZ_PER_LUONG;
  const time = new Date(goldSpot.at).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" });
  let rows = `<tr><td class="pair">XAU/USD<small>Vàng thế giới, 1 oz troy</small></td><td class="num">${fmt(usdOz)} $</td><td class="num">oz</td></tr>
  <tr><td class="pair">Quy đổi<small>1 lượng = 1,20565 oz</small></td><td class="num">${fmt(usdLuong)} $</td><td class="num">lượng</td></tr>`;
  if (goldXag) rows += `<tr><td class="pair">XAG/USD<small>Bạc thế giới, 1 oz troy</small></td><td class="num">${fmt(goldXag)} $</td><td class="num">oz</td></tr>`;
  if (goldFx) rows += `<tr><td class="pair">Quy đổi VND<small>Theo tỷ giá USD/VND ${fmt(goldFx, 0)}, tham khảo</small></td><td class="num">${fmt(usdLuong * goldFx, 0)} ₫</td><td class="num">lượng</td></tr>`;
  el.innerHTML = `<table class="price"><thead><tr><th>Mục</th><th class="num">Giá</th><th class="num">Đơn vị</th></tr></thead><tbody>${rows}</tbody></table>
  <p class="table-note">Nguồn: Gold API (gold-api.com, miễn phí), cập nhật ${time}. Tỷ giá USD/VND: open.er-api.com. Giá quy đổi chỉ để so sánh tương đối, chưa gồm thuế, phí và chênh lệch trong nước.</p>`;
}

/* ---------- Gold chart (PAXG tham khảo, cùng bộ chỉ báo) ---------- */
let goldXag = null;
let goldKline = null, goldKlineError = false;

/* ---------- Vàng trong nước (SJC, nhẫn, DOJI, Phú Quý từ nguồn công khai) ---------- */
let vangVN = null, vangVNError = false;
async function loadVangVN() {
  try {
    const live = await loadLive();
    if (live && live.vang && live.vang.sjc && live.vang.sjc.buy) vangVN = live.vang;
    else vangVNError = true;
  } catch (e) { vangVNError = true; }
  if ((currentRoute === "vang" || currentRoute === "bang-gia")) renderVangVN();
}
function renderVangVN() {
  const el = document.getElementById("gold-vn");
  if (!el) return;
  if (vangVNError && !vangVN) { el.innerHTML = '<div class="note">Chưa tải được giá vàng trong nước từ nguồn công khai. Trang tự thử lại sau ít phút.</div>'; return; }
  if (!vangVN) { el.innerHTML = '<p class="muted">Đang tải giá trong nước…</p>'; return; }
  const fmtK = (v) => (v > 0 ? "+" : "") + fmt(v / 1000, 0) + "k";
  const row = (label, sub, d) => (d && d.buy) ? `<tr><td class="pair">${label}<small>${sub}</small></td><td class="num">${fmt(d.buy, 0)} ₫</td><td class="num">${fmt(d.sell, 0)} ₫</td><td class="num ${d.change < 0 ? "down" : "up"}">${d.change ? fmtK(d.change) : "—"}</td></tr>` : "";
  const rows = row("SJC", "Vàng miếng, 1 lượng", vangVN.sjc) + row("Nhẫn trơn 9999", "Bảo Tín, 1 lượng", vangVN.nhan) + row("DOJI", "DOJI HCM, 1 lượng", vangVN.doji) + row("Phú Quý", "Phú Quý SJC, 1 lượng", vangVN.phuquy);
  const time = vangVN.at ? new Date(vangVN.at).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" }) : "";
  el.innerHTML = `<table class="price"><thead><tr><th>Thương hiệu</th><th class="num">Mua vào</th><th class="num">Bán ra</th><th class="num">± phiên</th></tr></thead><tbody>${rows}</tbody></table>
  <p class="table-note">Nguồn: tổng hợp niêm yết công khai (vang.today), cập nhật ${time}, tự động mỗi 30 phút. PAXG trong bảng giá chỉ là vàng token hóa, tham khảo, không thay giá SJC.</p>`;
}
async function loadGoldKlines() {
  const fresh = cacheGet("wlv_paxg_daily", CHART_TTL);
  if (fresh) { goldKline = fresh; goldKlineError = false; }
  else if (Date.now() < backoffUntil) {
    const stale = cacheGetStale("wlv_paxg_daily");
    if (stale) { goldKline = stale.data; goldKlineError = false; }
  } else {
    try {
      const data = await fetchJSON("https://api.coingecko.com/api/v3/coins/pax-gold/market_chart?vs_currency=usd&days=250&interval=daily");
      goldKline = data.prices.map((k) => ({ t: k[0], c: k[1] }));
      goldKlineError = false;
      cacheSet("wlv_paxg_daily", goldKline);
    } catch (e) {
      const stale = cacheGetStale("wlv_paxg_daily");
      if (stale) { goldKline = stale.data; goldKlineError = false; }
      else { goldKline = null; goldKlineError = true; }
    }
  }
  if ((currentRoute === "vang" || currentRoute === "bang-gia")) renderGoldChart();
}


/* ---------- FX majors (ECB reference via frankfurter.dev) ---------- */
const FX_PAIRS = [
  { pair: "EUR/USD", cur: "EUR", inv: true, d: 4 },
  { pair: "GBP/USD", cur: "GBP", inv: true, d: 4 },
  { pair: "AUD/USD", cur: "AUD", inv: true, d: 4 },
  { pair: "NZD/USD", cur: "NZD", inv: true, d: 4 },
  { pair: "USD/JPY", cur: "JPY", inv: false, d: 2 },
  { pair: "USD/CHF", cur: "CHF", inv: false, d: 4 },
  { pair: "USD/CAD", cur: "CAD", inv: false, d: 4 },
];
let fxRows = null, fxDate = null, fxError = false, vndRate = null;
async function loadFx() {
  const fresh = cacheGet("wlv_fx", 6 * 60 * 60 * 1000);
  if (fresh) { applyFx(fresh); return; }
  if (Date.now() < backoffUntil) { const s = cacheGetStale("wlv_fx"); if (s) applyFx(s.data); return; }
  try {
    const since = new Date(Date.now() - 12 * 86400000).toISOString().slice(0, 10);
    const data = await fetchJSON(`https://api.frankfurter.dev/v1/${since}..?base=USD&symbols=EUR,GBP,AUD,NZD,JPY,CHF,CAD`);
    const dates = Object.keys(data.rates).sort();
    const last = dates[dates.length - 1], prev = dates.length > 1 ? dates[dates.length - 2] : null;
    fxDate = last;
    fxRows = FX_PAIRS.map((p) => {
      const cur = data.rates[last][p.cur];
      const price = p.inv ? 1 / cur : cur;
      let chg = null;
      if (prev && data.rates[prev][p.cur]) {
        const p0 = p.inv ? 1 / data.rates[prev][p.cur] : data.rates[prev][p.cur];
        chg = (price / p0 - 1) * 100;
      }
      return { pair: p.pair, price, chg, d: p.d };
    });
    try { const f = await fetchJSON("https://open.er-api.com/v6/latest/USD"); vndRate = f && f.rates ? f.rates.VND : null; } catch (e) { vndRate = null; }
    fxError = false;
    cacheSet("wlv_fx", { rows: fxRows, date: fxDate, vnd: vndRate });
  } catch (e) {
    const s = cacheGetStale("wlv_fx");
    if (s) applyFx(s.data); else { fxRows = null; fxError = true; }
  }
  if ((currentRoute === "fx" || currentRoute === "bang-gia")) renderFx();
}
function applyFx(d) { fxRows = d.rows; fxDate = d.date; vndRate = d.vnd || null; fxError = false; }

function renderFx() {
  const el = document.getElementById("fx-table");
  if (!el) return;
  if (fxError && !fxRows) { el.innerHTML = '<div class="note">Chưa tải được tỷ giá từ nguồn miễn phí. Trang tự thử lại sau.</div>'; return; }
  if (!fxRows) { el.innerHTML = '<p class="muted">Đang tải tỷ giá…</p>'; return; }
  const rows = fxRows.map((r) => {
    const cls = r.chg === null ? "" : (r.chg >= 0 ? "up" : "down");
    const sign = r.chg === null ? "" : (r.chg >= 0 ? "+" : "");
    return `<tr><td class="pair">${r.pair}</td><td class="num">${r.price.toLocaleString("vi-VN", { minimumFractionDigits: r.d, maximumFractionDigits: r.d })}</td><td class="num ${cls}">${r.chg === null ? "—" : sign + fmt(r.chg) + "%"}</td></tr>`;
  }).join("");
  const vndRow = vndRate ? `<tr><td class="pair">USD/VND<small>Tham khảo</small></td><td class="num">${fmt(vndRate, 0)}</td><td class="num">—</td></tr>` : "";
  el.innerHTML = `<table class="price"><thead><tr><th>Cặp</th><th class="num">Tỷ giá</th><th class="num">So phiên trước</th></tr></thead><tbody>${rows}${vndRow}</tbody></table>
  <p class="table-note">Nguồn: tỷ giá tham chiếu ECB qua Frankfurter (frankfurter.dev, miễn phí), ngày tham chiếu ${fxDate || "—"}; USD/VND từ open.er-api.com. Tỷ giá tham chiếu cập nhật mỗi ngày làm việc, không phải giá tick realtime và không phải tỷ giá mua bán tại ngân hàng.</p>`;
}

function renderTickerStrip() {
  const el = document.getElementById("ticker-strip");
  if (tickerError) { el.innerHTML = '<span class="muted">Chưa tải được giá trực tiếp — trang tự thử lại sau ít phút.</span>'; return; }
  if (!tickers.length) { el.innerHTML = '<span class="muted">Đang tải giá…</span>'; return; }
  el.innerHTML = tickers.map((t) => {
    const s = SYMBOLS.find((x) => x.id === t.id);
    const cls = t.changePct >= 0 ? "up" : "down";
    const sign = t.changePct >= 0 ? "+" : "";
    return `<span class="t"><span class="sym">${s.pair.split("/")[0]}</span>${fmtPrice(t.price)}$ <span class="${cls}">${sign}${fmt(t.changePct)}%</span></span>`;
  }).join("");
}

/* ---------- Indicator math ---------- */
function sma(v, p, at) { if (at + 1 < p) return null; let s = 0; for (let i = at - p + 1; i <= at; i++) s += v[i]; return s / p; }
function smaSeries(v, p) { return v.map((_, i) => sma(v, p, i)); }
function emaSeries(v, p) {
  const k = 2 / (p + 1), out = []; let prev = null;
  for (let i = 0; i < v.length; i++) {
    if (i < p - 1) { out.push(null); continue; }
    if (prev === null) { prev = sma(v, p, i); out.push(prev); continue; }
    prev = v[i] * k + prev * (1 - k); out.push(prev);
  }
  return out;
}
function rsiSeries(closes, p = 14) {
  const out = new Array(closes.length).fill(null);
  if (closes.length < p + 1) return out;
  let g = 0, l = 0;
  for (let i = 1; i <= p; i++) { const d = closes[i] - closes[i - 1]; if (d >= 0) g += d; else l -= d; }
  let ag = g / p, al = l / p;
  out[p] = al === 0 ? 100 : 100 - 100 / (1 + ag / al);
  for (let i = p + 1; i < closes.length; i++) {
    const d = closes[i] - closes[i - 1];
    ag = (ag * (p - 1) + Math.max(d, 0)) / p; al = (al * (p - 1) + Math.max(-d, 0)) / p;
    out[i] = al === 0 ? 100 : 100 - 100 / (1 + ag / al);
  }
  return out;
}

let klineData = null, klineError = false;
async function loadKlines() {
  const fresh = cacheGet("wlv_btc_daily", CHART_TTL);
  if (fresh) { klineData = fresh; klineError = false; }
  else if (Date.now() < backoffUntil) {
    const stale = cacheGetStale("wlv_btc_daily");
    if (stale) { klineData = stale.data; klineError = false; }
  } else {
    try {
      const live = await loadLive();
      if (live && live.btcDaily && Date.now() - live.at < 45 * 60 * 1000) {
        klineData = live.btcDaily.map((k) => ({ t: k[0], c: k[1] }));
      } else {
        const data = await fetchJSON("https://api.coingecko.com/api/v3/coins/bitcoin/market_chart?vs_currency=usd&days=250&interval=daily");
        klineData = data.prices.map((k) => ({ t: k[0], c: k[1] }));
      }
      klineError = false;
      cacheSet("wlv_btc_daily", klineData);
    } catch (e) {
      const stale = cacheGetStale("wlv_btc_daily");
      if (stale) { klineData = stale.data; klineError = false; }
      else { klineData = null; klineError = true; }
    }
  }
  if ((currentRoute === "thi-truong" || currentRoute === "bang-gia")) renderChart();
}

/* ---------- Chart drawing ---------- */
function drawLine(ctx, pts, x0, x1, y, min, max, h, color, width, dash) {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash || []);
  ctx.beginPath(); let started = false;
  pts.forEach((v, i) => {
    if (v === null) return;
    const px = x0 + (x1 - x0) * (i / (pts.length - 1));
    const py = y + h - h * ((v - min) / (max - min));
    if (!started) { ctx.moveTo(px, py); started = true; } else ctx.lineTo(px, py);
  });
  ctx.stroke(); ctx.setLineDash([]);
}

function renderChart() { drawFullChart(klineData, klineError, "chart-area", "chart", "rsi", "facts"); }
function renderGoldChart() { drawFullChart(goldKline, goldKlineError, "gchart-area", "gchart", "grsi", "gfacts"); }

function drawFullChart(klineData, klineError, areaId, cvId, rcId, factsId) {
  const box = document.getElementById(areaId);
  if (!box) return;
  if (klineError) { box.innerHTML = '<div class="note">Chưa tải được dữ liệu giá lịch sử (nguồn công khai giới hạn lượt gọi). Trang tự thử lại sau; nếu đã từng mở trang, số liệu gần nhất vẫn hiển thị.</div>'; return; }
  if (!klineData) { box.innerHTML = '<p class="muted">Đang tải nến ngày và tính chỉ báo…</p>'; return; }

  const N = 90;
  const data = klineData.slice(-N);
  const closes = data.map((d) => d.c);
  const at = closes.length - 1;
  const ma = {}; [20, 50, 65, 200].forEach((p) => { ma[p] = smaSeries(klineData.map((d) => d.c), p).slice(-N); });
  const ema = {}; [21, 34, 89, 200].forEach((p) => { ema[p] = emaSeries(klineData.map((d) => d.c), p).slice(-N); });
  const mid = smaSeries(klineData.map((d) => d.c), 21).slice(-N);
  const bbUp = mid.map((m, i) => {
    if (m === null) return null;
    const gi = klineData.length - N + i;
    const all = klineData.map((d) => d.c);
    let v = 0; for (let j = gi - 20; j <= gi; j++) v += (all[j] - m) ** 2;
    return m + 2 * Math.sqrt(v / 21);
  });
  const bbLow = mid.map((m, i) => m === null || bbUp[i] === null ? null : 2 * m - bbUp[i]);
  const rsi = rsiSeries(klineData.map((d) => d.c)).slice(-N);

  const allVals = closes.concat(ma[200].filter(Boolean), bbUp.filter(Boolean), bbLow.filter(Boolean));
  let min = Math.min(...allVals), max = Math.max(...allVals);
  const pad = (max - min) * 0.05; min -= pad; max += pad;

  const cv = document.getElementById(cvId);
  const dpr = window.devicePixelRatio || 1;
  const W = cv.clientWidth, H = cv.clientHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  const ctx = cv.getContext("2d"); ctx.scale(dpr, dpr);
  const x0 = 8, x1 = W - 62, y = 10, h = H - 34;

  ctx.strokeStyle = themeColor("--chart-grid"); ctx.lineWidth = 1; ctx.fillStyle = themeColor("--chart-text"); ctx.font = "11px Segoe UI, sans-serif";
  for (let i = 0; i <= 4; i++) {
    const gy = y + (h * i) / 4;
    ctx.beginPath(); ctx.moveTo(x0, gy); ctx.lineTo(x1, gy); ctx.stroke();
    const val = max - ((max - min) * i) / 4;
    ctx.fillText(fmtPrice(val), x1 + 6, gy + 4);
  }
  const dFirst = new Date(data[0].t), dLast = new Date(data[at].t);
  const fmtD = (d) => d.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" });
  ctx.fillText(fmtD(dFirst), x0, H - 6); ctx.fillText(fmtD(dLast), x1 - 26, H - 6);

  // Bollinger band area
  ctx.beginPath(); let started = false;
  bbUp.forEach((v, i) => { if (v === null) return; const px = x0 + (x1 - x0) * (i / (N - 1)); const py = y + h - h * ((v - min) / (max - min)); if (!started) { ctx.moveTo(px, py); started = true; } else ctx.lineTo(px, py); });
  for (let i = N - 1; i >= 0; i--) { const v = bbLow[i]; if (v === null) continue; const px = x0 + (x1 - x0) * (i / (N - 1)); const py = y + h - h * ((v - min) / (max - min)); ctx.lineTo(px, py); }
  ctx.closePath(); ctx.fillStyle = "rgba(184,134,11,0.07)"; ctx.fill();

  drawLine(ctx, bbUp, x0, x1, y, min, max, h, "#d8c48a", 1, [4, 3]);
  drawLine(ctx, bbLow, x0, x1, y, min, max, h, "#d8c48a", 1, [4, 3]);
  drawLine(ctx, mid, x0, x1, y, min, max, h, "#cbb26a", 1, [2, 3]);
  drawLine(ctx, ma[20], x0, x1, y, min, max, h, "#2e86de", 1.4);
  drawLine(ctx, ma[50], x0, x1, y, min, max, h, "#8e44ad", 1.4);
  drawLine(ctx, ma[200], x0, x1, y, min, max, h, "#c0392b", 1.6);
  drawLine(ctx, closes, x0, x1, y, min, max, h, themeColor("--chart-price"), 1.8);

  // RSI panel
  const rc = document.getElementById(rcId);
  rc.width = W * dpr; rc.height = rc.clientHeight * dpr;
  const rctx = rc.getContext("2d"); rctx.scale(dpr, dpr);
  const rh = rc.clientHeight - 16, ry = 6;
  rctx.strokeStyle = themeColor("--chart-grid"); rctx.beginPath(); rctx.moveTo(x0, ry + rh * 0.3); rctx.lineTo(x1, ry + rh * 0.3); rctx.moveTo(x0, ry + rh * 0.7); rctx.lineTo(x1, ry + rh * 0.7); rctx.stroke();
  rctx.fillStyle = themeColor("--chart-text"); rctx.fillText("70", x1 + 6, ry + rh * 0.3 + 4); rctx.fillText("30", x1 + 6, ry + rh * 0.7 + 4); rctx.fillText("RSI 14", x0, ry + rh + 12);
  drawLine(rctx, rsi, x0, x1, ry, 0, 100, rh, "#b8860b", 1.5);
  const lastRsi = rsi[at];
  if (lastRsi !== null) {
    const py = ry + rh - rh * (lastRsi / 100);
    rctx.fillStyle = "#b8860b"; rctx.beginPath(); rctx.arc(x1, py, 3, 0, 7); rctx.fill();
    rctx.fillText(fmt(lastRsi, 1), x1 + 6, py + 4);
  }

  box.innerHTML = "";
  const facts = [
    ["Đóng cửa gần nhất (UTC)", fmtPrice(closes[at]) + " $"],
    ["MA 20 / 50 ngày", (ma[20][at] ? fmtPrice(ma[20][at]) : "—") + " / " + (ma[50][at] ? fmtPrice(ma[50][at]) : "—")],
    ["MA 65 / 200 ngày", (ma[65][at] ? fmtPrice(ma[65][at]) : "—") + " / " + (ma[200][at] ? fmtPrice(ma[200][at]) : "—")],
    ["EMA 21 / 34 ngày", (ema[21][at] ? fmtPrice(ema[21][at]) : "—") + " / " + (ema[34][at] ? fmtPrice(ema[34][at]) : "—")],
    ["EMA 89 / 200 ngày", (ema[89][at] ? fmtPrice(ema[89][at]) : "—") + " / " + (ema[200][at] ? fmtPrice(ema[200][at]) : "—")],
    ["RSI 14", lastRsi !== null ? fmt(lastRsi, 1) : "—"],
    ["Bollinger (21, 2): trên / giữa / dưới", bbUp[at] !== null ? `${fmtPrice(bbUp[at])} / ${fmtPrice(mid[at])} / ${fmtPrice(bbLow[at])}` : "—"],
    ["Đỉnh / đáy 90 ngày", fmtPrice(Math.max(...closes)) + " / " + fmtPrice(Math.min(...closes))],
  ];
  document.getElementById(factsId).innerHTML = facts.map(([l, v]) => `<div class="fact"><div class="l">${l}</div><div class="v">${v}</div></div>`).join("");
}

/* ---------- Page fragments ---------- */
function marketTableHTML(limit) {
  if (tickerError) return '<div class="note">Chưa tải được giá trực tiếp (nguồn công khai giới hạn lượt gọi). Trang tự thử lại sau ít phút và hiển thị số liệu gần nhất đã lưu nếu có.</div>';
  if (!tickers.length) return '<p class="muted">Đang tải giá trực tiếp…</p>';
  const rows = (limit ? tickers.slice(0, limit) : tickers).map((t) => {
    const s = SYMBOLS.find((x) => x.id === t.id);
    const cls = t.changePct >= 0 ? "up" : "down";
    const sign = t.changePct >= 0 ? "+" : "";
    return `<tr><td class="pair">${s.pair}<small>${s.name}</small></td><td class="num">${fmtPrice(t.price)} $</td><td class="num ${cls}">${sign}${fmt(t.changePct)}%</td></tr>`;
  }).join("");
  return `<table class="price"><thead><tr><th>Cặp</th><th class="num">Giá</th><th class="num">24 giờ</th></tr></thead><tbody>${rows}</tbody></table>
  <p class="table-note">Nguồn: dữ liệu giá công khai, cập nhật lúc ${lastUpdate ? lastUpdate.toLocaleTimeString("vi-VN") : "—"}. Tự tải lại mỗi 90 giây (tối đa 30 phút nếu dùng bản ghi của máy chủ). Tất cả cặp quy về …/USD. PAXG là vàng token hóa, chỉ tham khảo, không thay giá vàng thế giới hay SJC.</p>`;
}

function barsHTML() {
  if (!tickers.length) return "";
  const maxAbs = Math.max(...tickers.map((t) => Math.abs(t.changePct)), 1);
  const rows = tickers.map((t) => {
    const s = SYMBOLS.find((x) => x.id === t.id);
    const w = Math.max(Math.abs(t.changePct) / maxAbs * 50, 0.6);
    const cls = t.changePct >= 0 ? "pos" : "neg";
    const sign = t.changePct >= 0 ? "+" : "";
    return `<div class="bar-row"><span>${s.pair.split("/")[0]}</span><div class="bar-track"><div class="bar-zero"></div><div class="bar-fill ${cls}" style="width:${w}%"></div></div><span class="${t.changePct >= 0 ? "up" : "down"}" style="text-align:right">${sign}${fmt(t.changePct)}%</span></div>`;
  }).join("");
  return `<h2 class="section">Biến động 24 giờ</h2><div class="card bars">${rows}</div>`;
}

const ARTICLES = {
  "nhan-dinh-24-11": {"image": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d2/Bitcoin_on_Laptop_Keyboard.jpg/1280px-Bitcoin_on_Laptop_Keyboard.jpg", "credit": "https://commons.wikimedia.org/wiki/File:Bitcoin_on_Laptop_Keyboard.jpg", "creditlabel": "Wikimedia Commons", "captext": "Biểu tượng Bitcoin trên bàn phím laptop", "tag": "Tin tức · Nhận định", "date": "Ngày 24 tháng 11 năm 2026", "title": "Nhận định sáng 24/11: Phố Wall bật mạnh, Bitcoin chưa theo kịp, VN-Index chờ dòng tiền", "intro": "Bản sáng thứ Ba 24/11 dùng phiên Mỹ 23/11 đã đóng cửa, phiên Việt Nam 23/11 và dữ liệu giá cập nhật khoảng 06:17-06:20 giờ Việt Nam. Không điểm vào, không dự đoán chắc chắn, không lời khuyên mua bán.", "body": "<h3>Cú hồi đang phân hóa</h3><p>Nasdaq Composite tăng 6,51% lên 24.089,56 điểm; S&P 500 tăng 4,73% lên 7.237,17; Dow Jones tăng 3,01% lên 49.595,31 trong phiên Mỹ 23/11, theo CNBC. Nvidia tăng hơn 31% sau tin Jensen Huang trở lại. Đây là cú hồi rất mạnh sau tuần bán tháo, không phải bằng chứng mọi khoản giảm đã được bù lại.</p><p>Bitcoin có lúc bật gần 64.500 USD sau tin Nvidia rồi lùi về quanh 61.000 USD trong phiên theo CoinDesk. Dữ liệu CoinGecko gần 06:20 cho giá khoảng 61.424 USD. Giá này thuộc thời điểm ghi nhận, không phải báo giá liên tục. Tương quan với Nasdaq không buộc Bitcoin tăng cùng tỷ lệ mỗi ngày.</p><h3>Khung ngày Bitcoin còn dưới các đường trung bình</h3><p>Từ chuỗi giá ngày CoinGecko, mẫu gần nhất gồm cả điểm giá hiện tại cho MA 20 khoảng 68.550 USD, MA 50 khoảng 76.188 USD và MA 200 khoảng 72.241 USD. Giá vẫn thấp hơn cả ba đường. Đây là phép mô tả theo chuỗi tổng hợp của nguồn, có thể khác nến của từng sàn; điểm cuối chưa phải ngày UTC hoàn tất nên các giá trị còn thay đổi.</p><p>Nhịp hồi ngắn hạn và trạng thái yếu trên khung ngày có thể cùng tồn tại. Cần quan sát giá có giữ được phần hồi và sức mua có lan rộng hay không, thay vì mặc định một cây nến mạnh đã xác nhận đảo chiều.</p><h3>Vàng, bạc và thị trường Việt Nam</h3><p>Gold-api.com lúc khoảng 06:17 cho vàng 3.629,60 USD/oz và bạc 43,068 USD/oz. Đây là giá quốc tế, không phải niêm yết vàng bạc trong nước. Phiên Mỹ trước đó vàng hồi mạnh ngay cả khi USD tăng, cho thấy vai trò của nhu cầu tiền mặt và giải chấp có thể khiến quan hệ thường thấy thay đổi.</p><p>VN-Index kết phiên 23/11 ở 1.697,14 điểm, tăng 8,35 điểm, trong khi giá trị giao dịch HOSE gần 12.691 tỷ đồng. Khối ngoại bán ròng khoảng 419 tỷ đồng trên HOSE. Một phiên hồi đã xuất hiện, nhưng dòng tiền và độ lan tỏa cần được đánh giá tiếp trong phiên 24/11, không mượn sự hưng phấn ở Mỹ để kết luận thay.</p><h3>Tâm lý và dòng tiền: đọc đúng ngày</h3><p>VIX phiên Mỹ 23/11 ở 26,62 theo CBOE qua Yahoo Finance, giảm khoảng 25,8%. Fear & Greed crypto vẫn là 11/100 với dấu thời gian ngày 23/11 UTC vì bản ngày mới chưa được công bố khi kiểm. Hai thước đo phản ánh hai thị trường, không có nghĩa một bên sai.</p><p>Farside lúc khoảng 06:18 ghi dòng tiền ETF Bitcoin spot phiên Mỹ 23/11 tạm tính -61,1 triệu USD, IBIT cùng nhiều quỹ chưa có số. Không đọc ô chưa báo là dòng tiền bằng không. Phiên 20/11 nay đã đủ số, tổng -669,2 triệu USD, trong đó IBIT -544,7 triệu USD.</p><p><a href=\"#/tam-ly\">Xem tâm lý các thị trường</a> · <a href=\"#/tin-tuc\">Đọc các bản tin mới</a>.</p>", "takeaway": "Giá hồi mạnh không làm rủi ro biến mất. Hôm nay cần nhìn thị trường nào giữ được nhịp hồi và có dòng tiền đi cùng. Quản trị vốn là chén thánh duy nhất; volume vào lệnh không chạy theo cảm xúc của bảng điện.", "source": "Nguồn: CNBC, CoinDesk, CoinGecko, CBOE qua Yahoo Finance, alternative.me, Farside Investors, gold-api.com, CafeF, Thời báo Tài chính Việt Nam.", "back": "#/tin-tuc", "backLabel": "Quay lại Tin tức mới nhất"},
  "nhan-dinh-23-11": {
    image: "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d2/Bitcoin_on_Laptop_Keyboard.jpg/1280px-Bitcoin_on_Laptop_Keyboard.jpg", credit: "https://commons.wikimedia.org/wiki/File:Bitcoin_on_Laptop_Keyboard.jpg", creditlabel: "Wikimedia Commons", captext: "Biểu tượng bitcoin trên bàn phím laptop",
    tag: "Tin tức · Nhận định", date: "Ngày 23 tháng 11 năm 2026", title: "Nhận định đầu ngày 23/11: BTC giữ lại 60.000 USD sau cuối tuần thủng 55.000, VN-Index mở tuần dưới 1.700",
    intro: "Bản nhận định sáng 23/11 (thứ Hai) dùng số liệu thật: giá BTC tổng hợp từ CoinGecko lúc 06:28, giá đóng cửa tuần của chứng khoán Mỹ và VN-Index, cùng tin qua đêm từ châu Á. Chỉ mô tả trạng thái thị trường, không điểm vào, không lệnh, không hứa hướng đi.",
    body: `
      <h3>Giá đã xảy ra</h3>
      <ul>
        <li>BTC/USD đóng nến ngày 22/11 (theo UTC) ở 61.009 USD. Đến 06:28 sáng nay, giá giao dịch quanh 60.927 USD. Cuối tuần giá có lúc thủng 55.130 USD, mức thấp nhất kể từ tháng 9/2024, rồi bật lại. Bitcoin vừa khép chuỗi 6 tuần giảm liên tiếp, dài nhất kể từ năm 2022.</li>
        <li>Phố Wall khép tuần tệ nhất từ 2020: Dow Jones mất 8%, Nasdaq mất khoảng 10%, S&P 500 mất 8,6%. Cả S&P 500 và Dow đều nằm trong vùng điều chỉnh.</li>
        <li>Vàng thế giới phiên Chủ nhật mất 2,42% còn 3.538,31 USD/oz; bạc mất 3,88% còn 41,22 USD/oz. Trong nước, SJC sáng nay giữ 128,5-133,5 triệu đồng/lượng.</li>
        <li>VN-Index đóng tuần trước ở 1.688,8 điểm, mất 2,7% trong tuần. Khối ngoại bán ròng khoảng 3.300 tỷ đồng, cao nhất 6 tuần. Phiên đầu tuần hôm nay là lúc kiểm định lại vùng 1.650-1.700 điểm.</li>
      </ul>
      <h3>Bộ chỉ báo cố định nói gì</h3>
      <ul>
        <li>BTC/USD nằm dưới cả các đường MA chính: MA 20 ở 69.340; MA 50 ở 76.686; MA 200 ở 72.334 USD.</li>
        <li>RSI 14 của BTC ở 19,0, vùng quá bán sâu theo thang thông dụng. Đây là mô tả trạng thái, không phải tín hiệu mua.</li>
        <li>Dải Bollinger (21, 2) có mép dưới ở 56.445 USD; giá đã chạm vùng này trong cuối tuần trước khi bật lại.</li>
      </ul>
      <h3>Hôm nay để ý gì</h3>
      <ul>
        <li>VN-Index mở phiên đầu tuần: theo dõi vùng 1.650-1.700 điểm và thanh khoản. Các công ty chứng khoán đồng thuận chưa gọi là đảo chiều cho tới khi chỉ số đóng cửa trên 1.700 kèm khối lượng vượt trung bình. <a href="#/tin/vn-index-tuan-moi-cho-kiem-dinh-lai-moc-1700-2026-11-23">Đọc bản tin đầy đủ</a>.</li>
        <li>Đài Loan áp lệnh cấm bán khống lần đầu kể từ 2015, Hàn Quốc lần đầu kích hoạt quỹ bình ổn thị trường 100.000 tỷ won. Đây là hai động thái hỗ trợ hiếm gặp từ châu Á. <a href="#/tin/dai-loan-cam-ban-khong-co-phieu-giam-lan-dau-tu-2015-2026-11-23">Đọc bản tin đầy đủ</a>.</li>
        <li>Tuần này Mỹ công bố lạm phát PCE vào thứ Tư, nghỉ Lễ Tạ ơn thứ Năm và giao dịch nửa ngày thứ Sáu; thanh khoản toàn cầu thường mỏng dịp này.</li>
      </ul>
      <h3>Quá khứ nhắc gì</h3>
      <ul>
        <li>Tháng 3/2020, RSI ngày của BTC cũng rơi xuống vùng quá bán sâu tương tự trước khi thị trường dần cân bằng. Quá bán mô tả cú bán đã đi xa, nó không hứa đáy đã xong. <a href="#/bai/flash-crash-2020">Đọc lại vụ việc</a>.</li>
      </ul>`,
    takeaway: "Đúc kết hôm nay: BTC giữ lại được 60.000 USD sau cuối tuần thủng 55.000 nhưng vẫn nằm dưới mọi đường MA chính; VN-Index bước vào tuần mới dưới 1.700 điểm với khối ngoại bán ròng cao nhất 6 tuần. Số liệu trước, cảm xúc sau.",
    source: "Nguồn số liệu: nến ngày BTC/USD tổng hợp từ CoinGecko lúc 06:28 23/11/2026; giá đóng cửa chứng khoán Mỹ theo Reuters và AP; giá vàng, bạc theo iEconomy; khối ngoại và kịch bản VN-Index theo Thời báo Tài chính Việt Nam và Báo Đầu tư; tin Đài Loan, Hàn Quốc theo MLQ.ai. Giờ ghi trong bài là giờ Việt Nam.",
    back: "#/tin-tuc", backLabel: "Quay lại Tin tức mới nhất",
  },
  "nhan-dinh-22-11": {
    image: "https://upload.wikimedia.org/wikipedia/commons/3/36/Physical_Bitcoin_by_Mike_Cauldwell_%28Casascius%29.jpg", credit: "https://commons.wikimedia.org/wiki/File:Physical_Bitcoin_by_Mike_Cauldwell_(Casascius).jpg", captext: "Đồng bitcoin vật lý Casascius",
    tag: "Tin tức · Nhận định", date: "Ngày 22 tháng 11 năm 2026", title: "Nhận định đầu ngày 22/11: BTC bật lại 60.000 USD sau đáy hai năm, Phố Wall khép tuần tệ nhất từ 2020",
    intro: "Bản nhận định sáng 22/11 (Chủ nhật) dùng số liệu thật: nến ngày BTC tổng hợp từ CoinGecko cập nhật lúc 06:22, giá đóng cửa tuần của chứng khoán Mỹ và vàng thế giới, giá SJC sáng nay. Chỉ mô tả trạng thái thị trường, không điểm vào, không lệnh, không hứa hướng đi.",
    body: `
      <h3>Giá đã xảy ra</h3>
      <ul>
        <li>BTC/USD đóng nến ngày 21/11 (theo UTC) ở 58.818 USD. Đến 06:22 sáng nay, giá giao dịch quanh 60.216 USD, bật khoảng 9% từ đáy tuần 55.130 USD, mức thấp nhất kể từ tháng 9/2024. Sáu nến ngày gần nhất đóng lần lượt ở 65.305, 64.841, 64.889, 62.997, 61.921 và 58.818 USD.</li>
        <li>Phố Wall khép tuần tồi tệ: Dow Jones mất 8% cả tuần, tệ nhất kể từ tháng 3/2020; Nasdaq giảm khoảng 10%, tệ nhất trong hơn 6 năm; S&P 500 mất 8,6%, tệ nhất từ tháng 4/2025. Cả S&P 500 và Dow đều đóng tuần trong vùng điều chỉnh (giảm hơn 10% từ đỉnh).</li>
        <li>Vàng thế giới đóng tuần quanh 3.539 USD/oz, mất gần 9%, tuần giảm mạnh nhất trong 8 tháng; có lúc chạm 3.502,93 USD/oz. Trong nước, SJC sáng nay niêm yết 128,5-133,5 triệu đồng/lượng, cả tuần mất 6 triệu đồng ở chiều mua vào.</li>
        <li>VN-Index đóng tuần ở 1.688,8 điểm. Hôm nay là Chủ nhật; phiên tới của thị trường Việt Nam là sáng thứ Hai 23/11.</li>
      </ul>
      <h3>Bộ chỉ báo cố định nói gì</h3>
      <ul>
        <li>BTC/USD nằm dưới cả các đường MA chính: MA 20 ở 71.033; MA 50 ở 77.648; MA 200 ở 72.540 USD.</li>
        <li>RSI 14 của BTC ở 17,4, vùng quá bán sâu theo thang thông dụng. Đây là mô tả trạng thái, không phải tín hiệu mua.</li>
      </ul>
      <h3>Tin qua đêm cần kể tới</h3>
      <ul>
        <li>Cú bật của BTC diễn ra sau khi khoảng 1,8 tỷ USD lệnh đòn bẩy bị thanh lý trong 24 giờ, phần lớn là lệnh mua. Glassnode ghi nhận cụm thanh lý 59.000-62.000 USD đã được dọn sạch; CryptoQuant gọi tuần qua là 'capitulation cực độ' với 11,3 tỷ USD lỗ được chốt thực tế trong 7 ngày. <a href="#/tin/bitcoin-bat-lai-60000-sau-day-2-nam-2026-11-22">Đọc bản tin đầy đủ</a>.</li>
        <li>Kalshi sẽ hầu tòa tại New York lúc 11:30 sáng thứ Hai theo giờ Mỹ (23:30 giờ Việt Nam); lệnh đề xuất của bang có thể buộc sàn ngừng hoạt động toàn quốc. <a href="#/tin/kalshi-hau-toa-thu-hai-tai-new-york-2026-11-22">Đọc bản tin đầy đủ</a>.</li>
        <li>Thị trường đang đặt cược gần như chắc chắn Fed tăng lãi suất trong tháng 12, theo công cụ FedWatch của CME. Thống đốc Waller nhắc khả năng tăng 0,5 điểm phần trăm.</li>
        <li>Tuần tới thị trường Mỹ nghỉ Lễ Tạ ơn thứ Năm 26/11 và giao dịch nửa ngày thứ Sáu, thanh khoản thường mỏng.</li>
      </ul>
      <h3>Những mức cần theo dõi, không phải điểm vào</h3>
      <ul>
        <li>Đáy 55.130 USD của tuần qua là mốc đối chiếu gần nhất trên khung ngày. Phía trên, ngưỡng tâm lý 60.000 USD vừa được lấy lại trong cuối tuần thanh khoản mỏng; QCP Capital lưu ý phiên Mỹ thứ Hai mới là bài kiểm tra thật.</li>
        <li>Cụm MA 20 và MA 200 quanh 71.000-72.500 USD vẫn là vùng đầu tiên để hình ảnh khung ngày đổi trạng thái; giá hiện cách vùng này khoảng 17%.</li>
        <li>Với vàng, mốc 3.500 USD/oz là ngưỡng tâm lý ngay dưới đáy tuần; giới phân tích chỉ vùng 3.256-3.280 USD (đáy tháng 7/2025) nếu mốc này vỡ.</li>
      </ul>`,
    takeaway: "Đúc kết hôm nay: BTC bật lại sau khi chạm đáy hai năm nhưng vẫn nằm dưới mọi đường MA chính, còn chứng khoán Mỹ và vàng cùng khép tuần tệ nhất nhiều tháng. Ba dữ kiện đó mô tả một thị trường vừa dọn xong một đợt bán cưỡng chế lớn, chúng không hứa điều gì về phiên tới.",
    source: "Nguồn số liệu: nến ngày BTC/USD tổng hợp từ CoinGecko lúc 06:22 22/11/2026; giá đóng cửa chứng khoán Mỹ theo Reuters và VnEconomy; giá vàng và SJC theo VietNamNet; dữ kiện thanh lý, ETF và pháp lý theo CoinDesk và The Block. Giờ ghi trong bài là giờ Việt Nam.",
    back: "#/tin-tuc", backLabel: "Quay lại Tin tức mới nhất",
  },
  "nhan-dinh-21-11": {
    image: "https://upload.wikimedia.org/wikipedia/commons/3/36/Physical_Bitcoin_by_Mike_Cauldwell_%28Casascius%29.jpg", credit: "https://commons.wikimedia.org/wiki/File:Physical_Bitcoin_by_Mike_Cauldwell_(Casascius).jpg", captext: "\u0110\u1ed3ng bitcoin v\u1eadt l\u00fd Casascius",
    tag: "Tin t\u1ee9c \u00b7 Nh\u1eadn \u0111\u1ecbnh", date: "Ng\u00e0y 21 th\u00e1ng 11 n\u0103m 2026", title: "Nh\u1eadn \u0111\u1ecbnh \u0111\u1ea7u ng\u00e0y 21/11: BTC \u00e1p s\u00e1t \u0111\u00e1y n\u0103m 57.700 USD, Ph\u1ed1 Wall ng\u1eadp s\u1eafc \u0111\u1ecf",
    intro: "B\u1ea3n nh\u1eadn \u0111\u1ecbnh s\u00e1ng 21/11 (th\u1ee9 B\u1ea3y) d\u00f9ng s\u1ed1 li\u1ec7u th\u1eadt: n\u1ebfn ng\u00e0y BTC t\u1ed5ng h\u1ee3p t\u1eeb CoinGecko c\u1eadp nh\u1eadt l\u00fac 06:21, gi\u00e1 \u0111\u00f3ng c\u1eeda ch\u1ee9ng kho\u00e1n M\u1ef9 phi\u00ean 20/11 v\u00e0 v\u00e0ng th\u1ebf gi\u1edbi ch\u1ed1t tu\u1ea7n. Ch\u1ec9 m\u00f4 t\u1ea3 tr\u1ea1ng th\u00e1i th\u1ecb tr\u01b0\u1eddng, kh\u00f4ng \u0111i\u1ec3m v\u00e0o, kh\u00f4ng l\u1ec7nh, kh\u00f4ng h\u1ee9a h\u01b0\u1edbng \u0111i.",
    body: `
      <h3>Gi\u00e1 \u0111\u00e3 x\u1ea3y ra</h3>
      <ul>
        <li>BTC/USD \u0111\u00f3ng n\u1ebfn ng\u00e0y 20/11 (theo UTC) \u1edf 61.921 USD. \u0110\u1ebfn 06:21 s\u00e1ng nay, gi\u00e1 giao d\u1ecbch quanh 58.951 USD, ch\u1ec9 c\u00f2n c\u00e1ch \u0111\u00e1y 57.700 USD c\u1ee7a th\u00e1ng 6-7 kho\u1ea3ng 2%. N\u0103m n\u1ebfn ng\u00e0y g\u1ea7n nh\u1ea5t \u0111\u00f3ng l\u1ea7n l\u01b0\u1ee3t \u1edf 65.305, 64.841, 64.889, 62.997 v\u00e0 61.921 USD.</li>
        <li>Ph\u1ed1 Wall kh\u00e9p tu\u1ea7n trong s\u1eafc \u0111\u1ecf: S&P 500 m\u1ea5t 3,7% phi\u00ean th\u1ee9 S\u00e1u v\u00e0 ch\u00ednh th\u1ee9c r\u01a1i v\u00e0o v\u00f9ng \u0111i\u1ec1u ch\u1ec9nh (gi\u1ea3m h\u01a1n 10% t\u1eeb \u0111\u1ec9nh 6/10), Nasdaq gi\u1ea3m 5,3% trong phi\u00ean v\u00e0 10% c\u1ea3 tu\u1ea7n, tu\u1ea7n t\u1ec7 nh\u1ea5t k\u1ec3 t\u1eeb n\u0103m 2020. Ch\u1ec9 s\u1ed1 s\u1ee3 h\u00e3i VIX t\u0103ng 33% l\u00ean 37.</li>
        <li>V\u00e0ng c\u00f3 l\u00fac ch\u1ea1m 3.514 USD/oz trong phi\u00ean cu\u1ed1i tu\u1ea7n, th\u1ea5p nh\u1ea5t 14 th\u00e1ng; c\u1ea3 tu\u1ea7n m\u1ea5t h\u01a1n 8%, tu\u1ea7n gi\u1ea3m m\u1ea1nh nh\u1ea5t k\u1ec3 t\u1eeb th\u00e1ng 3.</li>
      </ul>
      <h3>B\u1ed9 ch\u1ec9 b\u00e1o c\u1ed1 \u0111\u1ecbnh n\u00f3i g\u00ec</h3>
      <ul>
        <li>BTC/USD n\u1eb1m d\u01b0\u1edbi c\u1ea3 c\u00e1c \u0111\u01b0\u1eddng MA ch\u00ednh: MA 20 \u1edf 71.040; MA 50 \u1edf 77.651; MA 200 \u1edf 72.540 USD.</li>
        <li>RSI 14 c\u1ee7a BTC \u1edf 17,6, v\u00f9ng qu\u00e1 b\u00e1n s\u00e2u theo thang th\u00f4ng d\u1ee5ng. \u0110\u00e2y l\u00e0 m\u00f4 t\u1ea3 tr\u1ea1ng th\u00e1i, kh\u00f4ng ph\u1ea3i t\u00edn hi\u1ec7u mua.</li>
      </ul>
      <h3>Tin qua \u0111\u00eam c\u1ea7n k\u1ec3 t\u1edbi</h3>
      <ul>
        <li>JPMorgan d\u1ef1 b\u00e1o Fed s\u1ebd t\u0103ng l\u00e3i su\u1ea5t 3 cu\u1ed9c h\u1ecdp li\u00ean ti\u1ebfp (th\u00e1ng 12, th\u00e1ng 1, th\u00e1ng 3), c\u1ed9ng th\u00eam 0,75 \u0111i\u1ec3m ph\u1ea7n tr\u0103m trong 4 th\u00e1ng. Deutsche Bank v\u00e0 Bank of America c\u0169ng k\u1ef3 v\u1ecdng \u0111\u1ee3t t\u0103ng th\u00e1ng 12. <a href="#/tin/jpmorgan-fed-se-tang-lai-suat-3-cuoc-hop-lien-tiep-2026-11-21">\u0110\u1ecdc b\u1ea3n tin \u0111\u1ea7y \u0111\u1ee7</a>.</li>
        <li>C\u00e1c qu\u1ef9 ETF Bitcoin b\u1ecb r\u00fat r\u00f2ng 582,2 tri\u1ec7u USD ng\u00e0y 19/11, n\u00e2ng t\u1ed5ng r\u00fat r\u00f2ng th\u00e1ng 11 l\u00ean kho\u1ea3ng 3,47 t\u1ef7 USD; c\u1ea3 th\u00e1ng ch\u1ec9 c\u00f3 hai ng\u00e0y c\u00f3 d\u00f2ng ti\u1ec1n v\u00e0o. <a href="#/tin/etf-bitcoin-rut-rong-582-trieu-usd-thang-11-chay-3-5-ty-2026-11-21">\u0110\u1ecdc b\u1ea3n tin \u0111\u1ea7y \u0111\u1ee7</a>.</li>
        <li>Nvidia m\u1ea5t 14% trong phi\u00ean th\u1ee9 S\u00e1u v\u00e0 23% c\u1ea3 tu\u1ea7n sau tin SEC \u0111i\u1ec1u tra k\u1ebf to\u00e1n. C\u1ed5 phi\u1ebfu Anthropic gi\u1ea3m 8,5% trong ng\u00e0y giao d\u1ecbch \u0111\u1ea7y \u0111\u1ee7 \u0111\u1ea7u ti\u00ean, v\u1ec1 quanh 89 USD, ch\u1ec9 c\u00f2n cao h\u01a1n gi\u00e1 IPO 83 USD kho\u1ea3ng 7%. <a href="#/tin/nasdaq-mat-10-phan-tram-trong-tuan-sp500-roi-vao-dieu-chinh-2026-11-21">\u0110\u1ecdc b\u1ea3n tin \u0111\u1ea7y \u0111\u1ee7</a>.</li>
        <li>VN-Index \u0111\u00f3ng tu\u1ea7n \u1edf 1.688,8 \u0111i\u1ec3m. H\u00f4m nay l\u00e0 th\u1ee9 B\u1ea3y, th\u1ecb tr\u01b0\u1eddng Vi\u1ec7t Nam ngh\u1ec9 giao d\u1ecbch; phi\u00ean t\u1edbi l\u00e0 s\u00e1ng th\u1ee9 Hai 23/11.</li>
      </ul>
      <h3>Nh\u1eefng m\u1ee9c c\u1ea7n theo d\u00f5i, kh\u00f4ng ph\u1ea3i \u0111i\u1ec3m v\u00e0o</h3>
      <ul>
        <li>\u0110\u00e1y 57.700 USD c\u1ee7a th\u00e1ng 6-7 l\u00e0 m\u1ed1c duy nh\u1ea5t c\u00f2n l\u1ea1i \u0111\u1ec3 \u0111\u1ed1i chi\u1ebfu tr\u00ean khung ng\u00e0y. N\u1ebfu m\u1ed1c n\u00e0y b\u1ecb ph\u00e1, BTC b\u01b0\u1edbc v\u00e0o v\u00f9ng ch\u01b0a t\u1eebng giao d\u1ecbch k\u1ec3 t\u1eeb n\u0103m 2024. \u0110\u00f3 l\u00e0 d\u1eef ki\u1ec7n, kh\u00f4ng ph\u1ea3i l\u1eddi d\u1ef1 \u0111o\u00e1n.</li>
        <li>Ph\u00eda tr\u00ean, c\u1ee5m MA 200 quanh 72.540 USD v\u00e0 MA 20 quanh 71.040 USD v\u1eabn l\u00e0 ng\u01b0\u1ee1ng \u0111\u1ea7u ti\u00ean \u0111\u1ec3 h\u00ecnh \u1ea3nh khung ng\u00e0y \u0111\u1ed5i tr\u1ea1ng th\u00e1i, v\u00e0 gi\u00e1 hi\u1ec7n c\u00e1ch c\u1ee5m n\u00e0y kho\u1ea3ng 19%.</li>
        <li>V\u1edbi v\u00e0ng, m\u1ed1c 3.500 USD l\u00e0 ng\u01b0\u1ee1ng t\u00e2m l\u00fd ngay d\u01b0\u1edbi \u0111\u00e1y 3.514 USD v\u1eeba t\u1ea1o; n\u1ebfn tu\u1ea7n t\u1edbi \u0111\u00f3ng tr\u00ean hay d\u01b0\u1edbi m\u1ed1c n\u00e0y l\u00e0 d\u1eef ki\u1ec7n \u0111\u1ec3 \u0111\u1ed1i chi\u1ebfu.</li>
      </ul>`,
    takeaway: "\u0110\u00fac k\u1ebft h\u00f4m nay: BTC \u0111ang \u1edf ngay tr\u00ean \u0111\u00e1y n\u0103m nay v\u1edbi RSI 17,6, Ph\u1ed1 Wall v\u1eeba c\u00f3 tu\u1ea7n t\u1ec7 nh\u1ea5t 18 th\u00e1ng, v\u00e0 c\u00e1c ng\u00e2n h\u00e0ng l\u1edbn nh\u1ea5t M\u1ef9 \u0111\u1ed3ng lo\u1ea1t d\u1ef1 b\u00e1o Fed t\u0103ng l\u00e3i su\u1ea5t li\u00ean ti\u1ebfp. Ba d\u1eef ki\u1ec7n \u0111\u00f3 m\u00f4 t\u1ea3 m\u1ed9t th\u1ecb tr\u01b0\u1eddng ch\u1ecbu \u00e1p l\u1ef1c \u0111\u1ed3ng th\u1eddi, ch\u1ee9 ch\u00fang kh\u00f4ng h\u1ee9a \u0111i\u1ec1u g\u00ec v\u1ec1 phi\u00ean t\u1edbi.",
    source: "Ngu\u1ed3n s\u1ed1 li\u1ec7u: n\u1ebfn ng\u00e0y BTC/USD t\u1ed5ng h\u1ee3p t\u1eeb CoinGecko l\u00fac 06:21 21/11/2026; gi\u00e1 \u0111\u00f3ng c\u1eeda ch\u1ee9ng kho\u00e1n M\u1ef9 theo Reuters v\u00e0 AP; gi\u00e1 v\u00e0ng theo FXStreet v\u00e0 CoinDesk; d\u1ef1 b\u00e1o Fed theo JPMorgan qua Reuters. Gi\u1edd ghi trong b\u00e0i l\u00e0 gi\u1edd Vi\u1ec7t Nam.",
    back: "#/tin-tuc", backLabel: "Quay l\u1ea1i Tin t\u1ee9c m\u1edbi nh\u1ea5t",
  },
  "nhan-dinh-20-11": {
    image: "https://upload.wikimedia.org/wikipedia/commons/3/36/Physical_Bitcoin_by_Mike_Cauldwell_%28Casascius%29.jpg", credit: "https://commons.wikimedia.org/wiki/File:Physical_Bitcoin_by_Mike_Cauldwell_(Casascius).jpg", captext: "Đồng bitcoin vật lý Casascius",
    tag: "Tin tức · Nhận định", date: "Ngày 20 tháng 11 năm 2026", title: "Nhận định đầu ngày 20/11: BTC phá đáy 90 ngày, RSI chạm 11",
    intro: "Bản nhận định sáng 20/11 dùng số liệu thật: nến ngày BTC tổng hợp từ CoinGecko, vàng thế giới cập nhật 06:26, cùng các tin qua đêm từ Fed và phiên IPO của Anthropic. Chỉ mô tả trạng thái thị trường, không điểm vào, không lệnh, không hứa hướng đi.",
    body: `
      <h3>Giá đã xảy ra</h3>
      <ul>
        <li>BTC/USD đóng nến ngày 19/11 (theo UTC) ở 62.997 USD. Đến 06:26 sáng nay, giá giao dịch quanh 61.907 USD, tức đã phá đáy 90 ngày và ở vùng thấp nhất kể từ tháng 7. Năm nến ngày gần nhất đóng lần lượt ở 65.305, 64.841, 64.889, 62.997 và hiện tại 61.907 USD.</li>
        <li>Vàng thế giới XAU/USD giao dịch quanh 3.629 USD/oz lúc 06:26, sau khi có thời điểm rơi dưới 3.700 USD trong phiên Mỹ, thấp nhất 14 tháng. Tỷ giá tham khảo USD/VND 25.704.</li>
        <li>Anthropic (ANT) đóng phiên đầu tiên trên Nasdaq ở 97,17 USD, tăng 17,07% so với giá IPO 83 USD, sau khi mở cửa tới 111,50 USD.</li>
      </ul>
      <h3>Bộ chỉ báo cố định nói gì</h3>
      <ul>
        <li>BTC/USD nằm dưới cả các đường MA chính: MA 20 ở 71.968; MA 50 ở 78.168; MA 200 ở 72.645 USD.</li>
        <li>RSI 14 của BTC ở 11,1, thấp hơn cả mức 22 của sáng hôm qua, tức vùng quá bán sâu theo thang thông dụng. Đây là mô tả trạng thái, không phải tín hiệu mua.</li>
      </ul>
      <h3>Tin qua đêm cần kể tới</h3>
      <ul>
        <li>Biên bản cuộc họp 27-28/10 của Fed cho thấy gần như tất cả quan chức nghiêng về tăng lãi suất thêm; Thống đốc Christopher Waller nói với CNBC ông ủng hộ tăng 50 điểm cơ bản trong tháng 12. Công cụ FedWatch của CME định giá 91% khả năng tăng 25 điểm cơ bản tháng 12.</li>
        <li>Các quỹ ETF Bitcoin giao ngay bị rút ròng hơn 300 triệu USD trong phiên thứ Tư, theo CoinDesk.</li>
        <li>Phản biện đáng chú ý: giá xăng bán buôn Mỹ đã rơi khoảng 20% trong ba tuần và một số chiến lược gia cho rằng áp lực lạm phát thực chất đang hạ, tức Fed có thể đang nhìn dữ liệu trễ. <a href="#/tin/fed-tang-lai-suat-sai-lam-gia-xang-2026-11-20">Đọc bản tin đầy đủ</a>.</li>
        <li>Chiều 19/11, VN-Index mất mốc 1.700 điểm trong phiên đáo hạn phái sinh; tính từ đầu năm, khối ngoại đã bán ròng 126.000 tỷ đồng trên HOSE, kỷ lục chưa từng có. <a href="#/tin/khoi-ngoai-ban-rong-126-nghin-ty-ky-luc-2026-11-20">Đọc bản tin đầy đủ</a>.</li>
      </ul>
      <h3>Những mức cần theo dõi, không phải điểm vào</h3>
      <ul>
        <li>Với đáy 90 ngày đã bị phá, BTC không còn mốc đáy gần nào trên khung ngày để đối chiếu; vùng giá hiện tại là vùng chưa từng giao dịch kể từ tháng 7. Đó là dữ kiện, không phải lời dự đoán.</li>
        <li>Phía trên, cụm MA 200 quanh 72.645 USD và MA 20 quanh 71.968 USD vẫn là ngưỡng đầu tiên để hình ảnh khung ngày đổi trạng thái, và giá hiện cách cụm này khoảng 14%.</li>
        <li>Với vàng, mốc 3.700 USD vừa bị xuyên trong phiên Mỹ; nến ngày hôm nay đóng trên hay dưới mốc này là dữ kiện để đối chiếu tiếp.</li>
      </ul>`,
    takeaway: "Đúc kết hôm nay: BTC phá đáy 90 ngày với RSI ở 11, vàng thấp nhất 14 tháng, và Fed nghiêng rõ về thắt chặt thêm trong tháng 12. Ba dữ kiện đó mô tả một thị trường đang chịu áp lực đồng thời, chứ chúng không hứa điều gì về phiên tới.",
    source: "Nguồn số liệu: nến ngày BTC/USD tổng hợp từ CoinGecko; XAU/USD từ Gold API lúc 06:26 20/11/2026; USD/VND từ open.er-api.com; dòng tiền ETF và giá đóng cửa ANT theo CoinDesk và Yahoo Finance. Giờ ghi trong bài là giờ Việt Nam.",
    back: "#/tin-tuc", backLabel: "Quay lại Tin tức mới nhất",
  },
  "nhan-dinh-19-11": {
    image: "https://upload.wikimedia.org/wikipedia/commons/3/36/Physical_Bitcoin_by_Mike_Cauldwell_%28Casascius%29.jpg", credit: "https://commons.wikimedia.org/wiki/File:Physical_Bitcoin_by_Mike_Cauldwell_(Casascius).jpg",
    tag: "Tin tức · Nhận định", date: "Ngày 19 tháng 11 năm 2026", title: "Nhận định đầu ngày 19/11: BTC sát đáy 90 ngày, RSI chạm 22",
    intro: "Bản nhận định sáng 19/11 dùng số liệu thật: nến ngày BTC đã đóng theo giờ UTC, vàng thế giới cập nhật 08:04, cùng tin trong ngày từ Fed. Chỉ mô tả trạng thái thị trường, không điểm vào, không lệnh, không hứa hướng đi.",
    body: `
      <h3>Giá đã xảy ra</h3>
      <ul>
        <li>BTC/USD đóng nến ngày gần nhất (theo UTC) ở 63.076,38 USD, giảm 2,39% trong 24 giờ qua. Đáy 90 ngày là 62.996,68 USD. Giá đóng cửa chỉ còn cách đáy này chưa tới 80 USD.</li>
        <li>ETH/USD 1.782,74 USD (-1,82%), SOL/USD 73,6 USD (-1,54%) tại thời điểm 08:22 sáng nay.</li>
        <li>Vàng thế giới XAU/USD giao dịch quanh 3.751,95 USD/oz lúc 08:04, nến ngày đóng ở 3.741,5 USD. Tỷ giá tham khảo USD/VND 25.704.</li>
      </ul>
      <h3>Bộ chỉ báo cố định nói gì</h3>
      <ul>
        <li>BTC/USD đang nằm dưới cả bốn đường MA: MA 20 ở 72.026,3; MA 50 ở 78.191,78; MA 65 ở 79.239,44; MA 200 ở 72.650,53 USD. Dưới cả bốn đường EMA (21, 34, 89, 200), đường gần nhất là EMA 21 ở 70.898,97 USD.</li>
        <li>RSI 14 của BTC ở 22,0, tức vùng quá bán theo thang thông dụng. Biên dưới Bollinger (21, 2) nằm ở 60.964,5 USD.</li>
        <li>Vàng thế giới cũng nằm dưới cả bốn đường MA: MA 20 ở 3.935,87; MA 50 ở 4.040,21; MA 65 ở 4.096,95; MA 200 ở 4.244,76 USD. RSI 14 của vàng ở 31,9, sát biên dưới Bollinger ở 3.715,38 USD.</li>
      </ul>
      <h3>Tin trong ngày cần kể tới</h3>
      <ul>
        <li>Rạng sáng 19/11 (giờ Việt Nam), Fed công bố biên bản cuộc họp 27-28/10: phần lớn quan chức vẫn nghiêng về thắt chặt thêm nếu kinh tế đi đúng kịch bản, đồng thời cảnh báo định giá tài sản và đòn bẩy có thể khuếch đại cú sốc. <a href="#/tin/fed-bien-ban-thang-10-cong-bo-2026-11-19">Đọc bản tin đầy đủ</a>.</li>
        <li>Ngày 18/11, các quỹ ETF Bitcoin bị rút ròng 240 triệu USD và CryptoQuant nhận định thị trường quay lại pha giảm. Đây là góc nhìn của một đơn vị phân tích, không phải kết luận.</li>
        <li>Chiều 18/11, VN-Index mất hơn 23 điểm, xuống sát mốc 1.700 khi khối ngoại bán mạnh ở nhóm ngân hàng lớn.</li>
      </ul>
      <h3>Những mức cần theo dõi, không phải điểm vào</h3>
      <ul>
        <li>Nếu nến ngày BTC đóng dưới 62.996,68 USD, thị trường sẽ có đáy 90 ngày mới. Đó là một dữ kiện, không phải tín hiệu mua hay bán.</li>
        <li>Phía trên, hình ảnh khung ngày chỉ đổi khi giá đóng cửa vượt lại EMA 21 quanh 70.899 USD, rồi tới cụm MA 200 quanh 72.650 USD. Giữa hai vùng đó là vùng chờ, không phải vùng đoán.</li>
        <li>Với vàng, biên dưới Bollinger 3.715,38 USD và MA 20 ở 3.935,87 USD là hai mức gần nhất để đối chiếu khi nến ngày đóng.</li>
      </ul>`,
    takeaway: "Đúc kết hôm nay: cả BTC lẫn vàng đều đóng nến dưới toàn bộ đường trung bình dài hạn, RSI ở vùng thấp, và giá đang đi sát các đáy 90 ngày. Đó là mô tả trạng thái, không phải lời hứa về hướng đi tiếp theo.",
    source: "Nguồn số liệu: nến ngày BTC/USD tổng hợp từ CoinGecko; XAU/USD từ Gold API lúc 08:04 19/11/2026; USD/VND từ open.er-api.com; biên bản Fed từ federalreserve.gov. Giờ ghi trong bài là giờ Việt Nam.",
    back: "#/tin-tuc", backLabel: "Quay lại Tin tức mới nhất",
  },
  "flash-crash-2020": {
    image: "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d2/Bitcoin_on_Laptop_Keyboard.jpg/1280px-Bitcoin_on_Laptop_Keyboard.jpg", credit: "https://commons.wikimedia.org/wiki/File:Bitcoin_on_Laptop_Keyboard.jpg",
    tag: "Bài học quá khứ", date: "Ngày 18 tháng 11 năm 2026", title: "12/3/2020: ngày Bitcoin mất gần nửa giá trị",
    intro: "Ngày 12/3/2020, Bitcoin trên Coinbase rơi từ vùng khoảng 7.900 USD xuống đáy quanh 3.850 USD, mất gần một nửa giá trị trong khoảng một ngày. Câu chuyện phía sau cây nến đó là bài học về thứ quan trọng hơn dự đoán.",
    body: `
      <p>Bạn có bao giờ mở app lên buổi sáng và thấy tài khoản giảm sâu đến mức mình đứng hình vài giây? Không phải giảm vài phần trăm. Mà là kiểu giảm khiến người ta hỏi: chuyện gì vừa xảy ra vậy?</p>
      <p>Ngày 12/3/2020, rất nhiều người cầm Bitcoin đã ở đúng khoảnh khắc đó. Trên sàn Coinbase, giá rơi từ vùng khoảng 7.900 USD xuống đáy quanh 3.850 USD, tức mất gần một nửa giá trị. CNBC hôm đó đưa tin Bitcoin mất một nửa giá trị chỉ trong hai ngày. Đây là dữ liệu nến thật của một sàn, không phải con số minh họa.</p>
      <p>Bối cảnh hôm đó là hoảng loạn toàn cầu vì dịch Covid. Chứng khoán, vàng, dầu, gần như mọi tài sản đều bị bán cùng lúc. Khi người ta sợ, họ không bán thứ nên bán. Họ bán thứ bán được ngay.</p>
      <p>Nhưng điều làm cú rơi thành thảm họa nằm ở một từ nghe khô khan: đòn bẩy. Đòn bẩy nghĩa là mình vay thêm tiền để đánh một lệnh lớn hơn vốn thật. Khi giá đi ngược đủ xa, sàn tự đóng lệnh của mình để đòi nợ. Người trong nghề gọi đó là thanh lý.</p>
      <p>Hôm 12/3, giá rơi kích hoạt thanh lý. Thanh lý nghĩa là sàn bán ra, và lượng bán đó lại đẩy giá rơi thêm, rồi lại kích hoạt thêm thanh lý mới. Một vòng xoáy. Trên chart ngày, giá xuyên qua mọi đường trung bình dài hạn trong một phiên, những vùng hỗ trợ trông rất chắc bị thủng trong vài giờ. Vì lúc đó lực bán là bán bắt buộc, không phải bán theo phân tích.</p>
      <p>Thanh khoản lúc hoảng loạn cũng mỏng như giấy. Nghĩa là không đủ người đứng ra mua, nên một lượng bán không quá lớn cũng kéo giá đi rất xa.</p>
      <p>Điểm nhẹ lòng: những người không dùng đòn bẩy hôm đó vẫn mất tiền trên giấy, nhưng họ còn nguyên vị thế để nhìn thị trường hồi lại sau đó. Người bị thanh lý thì không còn gì để chờ.</p>
      <h3>Một câu hỏi để tự nhìn lại mình (đây là gợi ý của người viết bài, không phải lời khuyên mua bán):</h3>
      <ul>
        <li>Nếu giá giảm 30% trong một ngày, lệnh của mình có bị sàn tự đóng không, hay mình vẫn được quyền ngồi yên?</li>
      </ul>`,
    takeaway: "Nhận định: đòn bẩy cao gặp thanh khoản mỏng thì không tồn tại vùng đáy an toàn. Quản trị rủi ro phải được đặt trước khi vào lệnh, không phải sau khi giá đã xuyên hỗ trợ.",
    source: "Nguồn: dữ liệu nến lịch sử BTC/USD trên Coinbase, qua <a href=\"https://www.coindesk.com/markets/2020/03/13/bitcoin-ekes-out-gains-but-remains-in-red-amid-broader-market-rebound\" target=\"_blank\" rel=\"noopener\">CoinDesk</a> (đáy 3.855 USD trên Coinbase) và <a href=\"https://www.cnbc.com/2020/03/13/bitcoin-loses-half-of-its-value-in-two-day-plunge.html\" target=\"_blank\" rel=\"noopener\">CNBC</a> (Bitcoin mất một nửa giá trị trong hai ngày). Nội dung giáo dục, không phải khuyến nghị mua bán.",
    back: "#/bai-hoc", backLabel: "Quay lại Bài học quá khứ",
  },
  "ftx-2022": {
    image: "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a0/Sam_Bankman-Fried.png/1280px-Sam_Bankman-Fried.png", credit: "https://commons.wikimedia.org/wiki/File:Sam_Bankman-Fried.png", captext: "Sam Bankman-Fried, nhà sáng lập FTX, tại hội nghị Bitcoin 2021",
    tag: "Bài học quá khứ", date: "Ngày 18 tháng 11 năm 2026", title: "FTX sập: khi niềm tin vào sàn là rủi ro lớn nhất",
    intro: "Tháng 11/2022, sàn FTX, một trong những sàn lớn nhất thế giới lúc bấy giờ, sụp đổ chỉ trong vài ngày. Người dùng mở app lên thấy tiền còn nguyên nhưng không rút được. Đây là câu chuyện về thứ đáng giá hơn lợi nhuận: niềm tin.",
    body: `
      <p>Có một cảm giác tệ hơn cả lỗ. Đó là mở app lên và thấy tiền vẫn ở đó, số dư vẫn hiện nguyên, nhưng nút rút tiền không còn tác dụng.</p>
      <p>Tháng 11/2022, hàng triệu người dùng sàn FTX trải qua đúng cảm giác đó. FTX lúc bấy giờ là một trong những sàn lớn nhất thế giới, có mặt trên quảng cáo thể thao, được coi là tên tuổi an toàn của ngành.</p>
      <p>Đầu tháng 11, một bài báo về bảng cân đối của Alameda Research, công ty giao dịch có liên quan mật thiết với FTX, làm dấy nghi vấn về sức khỏe của sàn. Chỉ trong một tuần, token FTT của sàn mất hơn 80% giá trị, từ vùng khoảng 22 USD. Người dùng đổ xô rút tiền. Sàn đông cứng. Ngày 11/11/2022, FTX nộp đơn phá sản.</p>
      <p>Các báo cáo công khai sau đó chỉ ra khoảng thiếu hụt lên tới hàng tỷ USD của tiền khách hàng. Người dùng cá nhân giữ toàn bộ tài sản trên sàn mất quyền rút trong một đêm, dù tài khoản vẫn hiển thị số dư.</p>
      <p>Cú sập không dừng ở khách hàng của FTX. Giá Bitcoin mất khoảng 20% trong tuần sự kiện, từ vùng trên 20.000 USD xuống còn quanh 16.600 USD. Các quỹ và sàn khác có khoản vay, ký quỹ hoặc token liên quan FTX lần lượt công bố thiệt hại. Khi một trụ cột lớn đổ, cả căn nhà rung.</p>
      <p>Bài học đau nhất ở đây không nằm ở kỹ thuật. Số dư mình nhìn thấy trên sàn thực chất là một khoản sàn nợ mình. Nó chỉ thành tiền của mình khi mình rút được ra. Đây là điều nhiều người chỉ hiểu sau khi đã muộn.</p>
      <p>Điểm nhẹ lòng: chia tài sản ra nhiều nơi giữ là một việc bình thường, làm được ngay, không cần giỏi phân tích. Đó cũng là một phần của quản trị vốn, ngang hàng với đặt dừng lỗ.</p>
      <h3>Một câu hỏi để tự nhìn lại mình (đây là gợi ý của người viết bài, không phải lời khuyên mua bán):</h3>
      <ul>
        <li>Nếu sàn mình đang dùng đóng rút tiền một tuần, mình mất gì? Câu trả lời đó cho biết mình đang giao phó bao nhiêu.</li>
      </ul>`,
    takeaway: "Nhận định: số dư hiển thị trên sàn là một khoản sàn nợ mình, không phải tài sản đang trong tay mình. Chia rủi ro lưu ký là một phần của quản trị vốn, ngang hàng với đặt dừng lỗ.",
    source: "Nguồn: <a href=\"https://www.coindesk.com/business/2022/11/02/divisions-in-sam-bankman-frieds-crypto-empire-blur-on-his-trading-titan-alamedas-balance-sheet\" target=\"_blank\" rel=\"noopener\">CoinDesk</a> (bài báo ngày 2/11/2022 về bảng cân đối của Alameda Research), <a href=\"https://www.coindesk.com/layer2/2022/11/09/8-days-in-november-what-led-to-ftxs-sudden-collapse\" target=\"_blank\" rel=\"noopener\">CoinDesk</a> (diễn biến 8 ngày sụp đổ, FTT mất hơn 80% trong một tuần), <a href=\"https://www.cnbc.com/2022/11/11/sam-bankman-frieds-cryptocurrency-exchange-ftx-files-for-bankruptcy.html\" target=\"_blank\" rel=\"noopener\">CNBC</a> (FTX nộp đơn phá sản ngày 11/11/2022), <a href=\"https://www.cnbc.com/2022/11/11/crypto-sell-off-resumes-as-week-long-ftx-saga-ends-in-bankruptcy-filing.html\" target=\"_blank\" rel=\"noopener\">CNBC</a> (Bitcoin mất 20,1% trong tuần sự kiện), hồ sơ phá sản công khai tại <a href=\"https://restructuring.ra.kroll.com/FTX/Home-DocketInfo/Home-Index\" target=\"_blank\" rel=\"noopener\">Kroll</a> (vụ FTX Trading Ltd. số 22-11068). Dữ liệu nến Coinbase. Nội dung giáo dục, không phải khuyến nghị mua bán.",
    back: "#/bai-hoc", backLabel: "Quay lại Bài học quá khứ",
  },
  "btc-2021-05": {
    image: "https://upload.wikimedia.org/wikipedia/commons/e/e4/Holding_Bitcoin_cryptocurrency_coin.jpg", credit: "https://commons.wikimedia.org/wiki/File:Holding_Bitcoin_cryptocurrency_coin.jpg", creditlabel: "Satheesh Sankaran / Wikimedia Commons", imageLicense: "https://creativecommons.org/licenses/by/2.0/", captext: "Đồng xu Bitcoin vật lý",
    tag: "Bài học quá khứ", date: "Ngày 18 tháng 11 năm 2026", title: "19/5/2021: Bitcoin rơi mạnh sau một đợt tăng nóng",
    intro: "Giữa tháng 5/2021, sau nhiều tháng tăng nóng, Bitcoin rơi từ vùng trên 50.000 USD xuống có lúc quanh 30.000 USD chỉ trong vài ngày. Cú rơi đó bắt đầu từ đâu, và vì sao nhiều người đoán đúng xu hướng vẫn mất tiền?",
    body: `
      <p>Có một kiểu lạc quan rất dễ nhận ra khi nhìn lại: ai cũng đúng, ai cũng lãi, và đứa nào nhắc rủi ro thì bị cười. Mình có từng ở trong một giai đoạn như vậy không?</p>
      <p>Nửa đầu năm 2021, Bitcoin tăng mạnh trong nhiều tháng. Không khí chung là hưng phấn. Nhiều người mới vào thị trường chưa từng thấy một đợt giảm thật sự, và đòn bẩy cao trở thành chuyện bình thường.</p>
      <p>Đòn bẩy nghĩa là vay thêm tiền để đánh lệnh lớn hơn vốn thật. Nó làm lãi to ra, và làm lỗ to ra y hệt. Khi giá đi ngược đủ xa, sàn tự đóng lệnh để thu hồi nợ, gọi là thanh lý.</p>
      <p>Giữa tháng 5/2021, chỉ trong vài ngày, Bitcoin giảm từ vùng trên 50.000 USD đầu tháng xuống có lúc quanh 30.000 USD. Cú đẩy đầu tiên kích hoạt thanh lý, thanh lý đẩy giá xuống thêm, rồi thêm thanh lý nữa. Cùng lúc đó, tin tức về việc Trung Quốc siết chặt khai thác và tiền mã hóa được nhiều bên nhắc đến như một yếu tố thời điểm. Nhưng cần nói thẳng: không ai tách được chính xác phần đóng góp của từng yếu tố.</p>
      <p>Điều đáng nhớ nữa là sau cú rơi, giá không về đáy rồi đi lên ngay. Thị trường còn nhiều tháng đi ngang và rung lắc. Người trụ được qua cú rơi vẫn phải trụ qua cả giai đoạn mệt mỏi phía sau.</p>
      <p>Nhìn lại, rủi ro lớn nhất giai đoạn đó không nằm ở một tin tức cụ thể. Nó nằm ở cấu trúc: quá nhiều người cùng lạc quan và cùng gánh đòn bẩy cao. Khi cả đám đứng chung một bên, chỉ một cú hất nhỏ cũng đủ làm nhiều người ngã.</p>
      <p>Điểm nhẹ lòng: mình không cần đoán đúng thị trường để tồn tại. Mình chỉ cần biết trước mình chịu được mức giảm bao nhiêu, rồi vào lệnh theo con số đó.</p>
      <h3>Một câu hỏi để tự nhìn lại mình (đây là gợi ý của người viết bài, không phải lời khuyên mua bán):</h3>
      <ul>
        <li>Nếu giá giảm 40% từ đỉnh gần nhất, tài khoản mình còn lại bao nhiêu, và mình có bị buộc phải bán không?</li>
      </ul>`,
    takeaway: "Nhận định: khi mọi người cùng lạc quan và cùng dùng đòn bẩy, rủi ro không nằm ở tin tức mà nằm ở cấu trúc vị thế. Hãy biết trước mình chịu được mức giảm bao nhiêu.",
    source: "Nguồn: dữ liệu nến lịch sử BTC/USD trên Coinbase; <a href=\"https://www.cnbc.com/2021/05/19/bitcoin-btc-price-plunges-but-bottom-could-be-near-.html\" target=\"_blank\" rel=\"noopener\">CNBC</a> (ngày 19/5/2021 Bitcoin có lúc giảm 30% về gần 30.000 USD); <a href=\"https://www.reuters.com/technology/china-says-it-will-crack-down-bitcoin-mining-trading-activities-2021-05-21/\" target=\"_blank\" rel=\"noopener\">Reuters</a> (Trung Quốc tuyên bố siết khai thác và giao dịch bitcoin). Mức giá nêu là gần đúng, không phải số liệu chính xác từng giây. Nội dung giáo dục, không phải khuyến nghị mua bán.",
    back: "#/bai-hoc", backLabel: "Quay lại Bài học quá khứ",
  },
  "luna-2022": {
    image: "https://upload.wikimedia.org/wikipedia/commons/2/29/Do_Kwon.png", credit: "https://commons.wikimedia.org/wiki/File:Do_Kwon.png", captext: "Do Kwon, nhà sáng lập Terra",
    tag: "Bài học quá khứ", date: "Ngày 18 tháng 11 năm 2026", title: "LUNA và UST 5/2022: khi stablecoin mất neo",
    intro: "Tháng 5/2022, UST, đồng stablecoin được coi là an toàn gần như tiền mặt, mất mốc 1 USD và kéo token LUNA từ hàng chục USD về gần bằng không trong vài ngày. Hàng chục tỷ USD bốc hơi. Dấu hiệu cảnh báo đã nằm ngay trước mắt.",
    body: `
      <p>Lãi 20% một năm, ổn định, gần như không rủi ro. Nếu ai đó nói với bạn một câu như vậy, bạn thấy gì trong người? Thích thú, hay thấy có gì đó không ổn?</p>
      <p>Đầu năm 2022, rất nhiều người đã gửi tiền vào UST, một stablecoin thuật toán của hệ sinh thái Terra, phần lớn vì mức lãi suất rất cao được quảng bá rộng rãi. Stablecoin nghĩa là đồng tiền mã hóa được thiết kế để luôn đổi được 1 đồng lấy 1 USD, nên người ta coi nó gần như tiền mặt.</p>
      <p>Nhưng UST không được bảo chứng bằng đô la thật trong két. Giá trị của nó dựa vào một cơ chế đổi qua lại với token LUNA. Nói đơn giản: khi UST mất mốc 1 USD, hệ thống cho phép đốt LUNA để kéo UST về mốc. Cơ chế này chỉ đẹp khi mọi người còn tin LUNA có giá.</p>
      <p>Tuần 9 đến 12 tháng 5 năm 2022, niềm tin đó gãy. UST mất mốc 1 USD. Người ta đổ xô thoát, LUNA bị in ra ngày càng nhiều để bù, giá LUNA vì thế rơi càng nhanh, rồi niềm tin lại gãy thêm. Vòng xoáy đó kéo LUNA từ vùng hàng chục USD về gần bằng không chỉ trong vài ngày. Hàng chục tỷ USD vốn hóa bốc hơi. Nhiều quỹ và người dùng cá nhân bị ảnh hưởng nặng.</p>
      <p>Điều đáng day dứt là dấu hiệu cảnh báo đã nằm ngay trước mắt: một mức lãi cao bất thường. Câu hỏi đúng lúc đó rất ngắn: tiền lãi đó đến từ đâu? Nếu câu trả lời mơ hồ, thì mức lãi đó chính là giá của một rủi ro mình chưa nhìn thấy.</p>
      <p>Điểm nhẹ lòng: mình không cần hiểu hết công nghệ phía sau một sản phẩm. Mình chỉ cần trả lời được nó trả lãi từ đâu trước khi bỏ tiền vào. Không trả lời được thì đứng ngoài cũng là một quyết định đàng hoàng.</p>
      <h3>Một câu hỏi để tự nhìn lại mình (đây là gợi ý của người viết bài, không phải lời khuyên mua bán):</h3>
      <ul>
        <li>Trong những thứ mình đang nắm giữ, thứ nào hứa lợi nhuận mà mình chưa giải thích được nó đến từ đâu?</li>
      </ul>`,
    takeaway: "Nhận định: lãi suất cao bất thường là chi phí của một rủi ro mình chưa nhìn thấy. Trước khi bỏ tiền, hãy trả lời được câu hỏi tiền lãi đến từ đâu.",
    source: "Nguồn: dữ liệu giá lịch sử LUNA, UST từ các sàn lớn; <a href=\"https://www.cnbc.com/2022/05/13/cryptocurrency-luna-crashes-to-0-as-ust-falls-from-peg-bitcoin-rises.html\" target=\"_blank\" rel=\"noopener\">CNBC</a> (ngày 13/5/2022 LUNA về 0 USD, UST mất neo 1 USD), <a href=\"https://www.cnbc.com/2022/05/12/what-this-weeks-terra-stablecoin-fiasco-means-for-crypto-and-what-investors-can-learn-from-it.html\" target=\"_blank\" rel=\"noopener\">CNBC</a> (Anchor hứa lãi gần 20% một năm; LUNA mất khoảng 98% trong tuần sự kiện), <a href=\"https://www.cnbc.com/2022/05/28/60-billion-terra-washout-not-cryptos-bear-stearns-moment-regulators.html\" target=\"_blank\" rel=\"noopener\">CNBC</a> (vụ sập làm bốc hơi khoảng 60 tỷ USD). Số liệu nêu ở mức gần đúng. Nội dung giáo dục, không phải khuyến nghị mua bán.",
    back: "#/bai-hoc", backLabel: "Quay lại Bài học quá khứ",
  },
  "tam-ly-hoc-ve-tien-read-fuscone": {
    image: "9-thu-vien-tam-ly-tien01.png", captext: "Hình ảnh minh họa",
    tag: "Kiến thức · Thư viện Vova", date: "Ngày 1 tháng 12 năm 2026", title: "Bạn đỏ tài khoản và tự hỏi mình dốt à? Câu chuyện người quét sàn để lại 8 triệu đô sẽ làm bạn nhẹ lòng",
    intro: "Ronald Read sửa xe 25 năm, quét sàn 17 năm, chết đi để lại hơn 8 triệu đô. Richard Fuscone từng học Harvard, làm giám đốc ở Merrill Lynch, rồi mất cả nhà. Hai con người này nói thay cho nhiều nhà đầu tư một điều ít ai dám nghe.",
    body: "<p>Bạn có từng nhìn tài khoản đỏ rồi tự hỏi: sao mình học nhiều thế mà vẫn thua? Có phải mình không đủ thông minh để chơi trò này?</p><p>Nếu có, ở lại vài phút. Câu chuyện dưới đây dành cho bạn.</p><p>Ronald Read lớn lên ở vùng quê Vermont, nước Mỹ. Ông là người đầu tiên trong nhà học hết cấp ba, và đi nhờ xe đến trường mỗi ngày. Sau đó ông sửa xe ở một trạm xăng suốt 25 năm, rồi quét sàn ở một cửa hàng suốt 17 năm. Ông mua căn nhà hai phòng ngủ giá 12.000 đô năm 38 tuổi và ở đó đến cuối đời. Sở thích của ông là chặt củi.</p><p>Năm 2014 ông mất, thọ 92 tuổi. Di chúc cho thấy ông để lại hơn 8 triệu đô: hai triệu cho các con riêng, hơn sáu triệu cho bệnh viện Brattleboro Memorial và thư viện Brooks Memorial ở quê ông. Không trúng số, không thừa kế. Theo cuốn sách, ông để dành phần ít ỏi mình có, mua cổ phiếu tốt, rồi chờ hàng chục năm cho lãi cộng dồn.</p><p>Cùng thời gian đó, báo chí nhắc đến một người khác: Richard Fuscone. Ông từng học Harvard Business School, có bằng MBA của Đại học Chicago, làm giám đốc ở Merrill Lynch rồi nghỉ hưu khi mới ngoài 40 tuổi. Ông vay nhiều tiền để mở rộng căn biệt thự khổng lồ ở Greenwich, mỗi tháng riêng việc giữ nhà đã tốn hơn 90.000 đô. Khủng hoảng 2008 đến, nợ lớn, tài sản khó bán. Năm 2010 ông khai phá sản. Căn biệt thự bị tịch thu và bán đấu giá năm 2014 với giá 8 triệu đô, chỉ bằng một phần tư mức bảo hiểm từng định giá.</p><p>Tác giả Morgan Housel viết trong sách rằng Ronald Read kiên nhẫn còn Richard Fuscone tham lam, và chỉ vậy là đủ để lấp khoảng cách học vấn giữa hai người. Đó là nhận xét của tác giả, mình không biết hai người nghĩ gì thật sự.</p><p>Theo cách đọc của mình, đoạn này gợi ý rằng bằng cấp và kiến thức có thể không đủ để giữ ta khỏi lòng tham và nỗi sợ, vì ai cũng có hai thứ đó.</p><p>Nhưng đây cũng là tin nhẹ lòng. Kỷ luật không cần bằng cấp. Theo tác giả, thành công về tiền là kỹ năng mềm, nơi cách bạn hành xử quan trọng hơn điều bạn biết.</p><h3>Ba câu hỏi để bạn tự nhìn lại chính mình (không phải lời khuyên mua bán):</h3><ul><li>Khi thấy lãi nhanh, mình thấy gì trong người? Tham hơn hay yên tâm hơn?</li><li>Khi thấy lỗ, mình định làm gì ngay lúc đó, và việc đó có kế hoạch từ trước không?</li><li>Mức rủi ro mình đang chịu có làm mình mất ngủ không? Quan điểm của kênh Vova: quản trị vốn là điều quan trọng nhất. Đây là quan điểm, không phải bảo đảm kết quả, và không có trong đoạn sách này.</li></ul>",
    takeaway: "Nhận định: Theo tác giả, hai người khác nhau ở cách hành xử chứ không ở bằng cấp. Giữ được cái đầu bình tĩnh có thể giúp ta bớt quyết định theo cảm xúc.",
    source: "Nguồn: sách Tâm Lý Học Về Tiền (The Psychology of Money), Morgan Housel, bản tiếng Việt 1980 Books, NXB Dân Trí, phần mở đầu. Kiểm chứng báo chí: Ronald Read qua <a href=\"https://www.businessinsider.com/ronald-read-secret-millionaire-2015-2\" target=\"_blank\" rel=\"noopener\">Business Insider</a>, <a href=\"https://www.cnbc.com/2015/02/09/heres-how-a-janitor-amassed-an-8m-fortune.html\" target=\"_blank\" rel=\"noopener\">CNBC</a> và <a href=\"https://www.wsj.com/articles/route-to-an-8-million-portfolio-started-with-frugal-living-1426780320\" target=\"_blank\" rel=\"noopener\">The Wall Street Journal</a>; Richard Fuscone qua <a href=\"https://nymag.com/intelligencer/2010/04/former_merrill_lynch_executive.html\" target=\"_blank\" rel=\"noopener\">NYMag</a> và <a href=\"https://archive.nytimes.com/dealbook.nytimes.com/2014/01/25/the-tale-of-the-8-million-bargain-house-in-greenwich/\" target=\"_blank\" rel=\"noopener\">The New York Times</a>. Nội dung giáo dục từ sách, không phải lời khuyên đầu tư cá nhân và không phải lời mời mua bán. Mỗi người tự quyết định theo hoàn cảnh của mình.",
    back: "#/kien-thuc", backLabel: "Quay lại Kiến thức",
  },
  "bai-tap-chien-luoc-ngach": {
    image: "10-thu-vien-chien-luoc-ngach01.png", captext: "Hình ảnh minh họa",
    tag: "Kiến thức · Thư viện Vova", date: "Ngày 1 tháng 12 năm 2026", title: "Bạn đang ôm hai chục mã mà chẳng hiểu mã nào? Một gia đình đã chọn đúng một chỗ và đứng yên đó",
    intro: "Hai gia đình, cùng năm 2000, cùng một số vốn. Theo lời tác giả, hai mươi năm sau một nhà có hơn 6 tỷ cùng dòng tiền mỗi tháng, nhà kia vừa đủ mua căn chung cư. Cuốn Bài Tập Chiến Lược Ngách kể vì sao.",
    body: "<p>Bạn có hay thấy mình chạy theo mọi thứ không? Hôm nay một mã, mai một coin khác, tuần sau lại nghe ai nói vàng sắp lên. Danh mục đầy ắp mà trong lòng không chắc chắn gì cả.</p><p>Cảm giác đó mệt, và rất nhiều người, kể cả người chơi lâu năm, đang có nó.</p><p>Tác giả Trịnh Văn Mạnh kể về chính gia đình mình. Bố ông đi làm từ năm 15 tuổi, hai mươi năm đạp xích lô, chạy xe lam. Tiền kiếm ra cứ chảy qua tay, gần như không giữ lại được.</p><p>Năm 2000, bố ông gom 200 triệu tiết kiệm, vay thêm 100 triệu, mua 88 mét vuông đất ở Trung Hòa, Cầu Giấy. Theo lời tác giả, đến năm 2012 đất đó khoảng 6,5 tỷ, gia đình xây 10 phòng cho thuê, mỗi tháng thu khoảng 20 triệu.</p><p>Cùng năm đó, một gia đình khác có vốn tương tự, mua xe chở hàng chạy các tỉnh và gửi ngân hàng. Làm chăm chỉ hai mươi năm, mãi gần đây mới mua được căn chung cư.</p><p>Lưu ý: các con số là lời kể của tác giả, chưa có nguồn độc lập kiểm chứng. Đây cũng là câu chuyện về bất động sản của một gia đình, mỗi trường hợp và mỗi thời điểm một khác, không thể suy ra kết quả cho người khác.</p><p>Điều tác giả rút ra: tập trung vào một ngách và làm thật tốt ngách của mình. Quan điểm đó là của tác giả, và nó mang tính giáo dục chứ không phải đảm bảo kết quả.</p><p>Nghe có hơi đau không? Một chút, vì ta dễ dàn trải. Nhưng nó cũng nhẹ lòng: bạn không cần hiểu cả thị trường để bắt đầu học.</p><h3>Ba câu hỏi để bạn tự nghĩ (không phải lời khuyên mua bán):</h3><ul><li>Trong những thứ mình đang theo dõi, mình thật sự hiểu thứ nào sâu nhất?</li><li>Nếu chỉ được học kỹ một thứ trong 30 ngày, mình muốn học thứ nào và vì sao?</li><li>Làm sao để mình học mà không đặt cược quá lớn khi chưa hiểu?</li></ul>",
    takeaway: "Nhận định: Hiểu sâu một chỗ thường làm ta bớt bối rối hơn chạy theo mọi chỗ. Đó là điều tác giả muốn nói, và bạn có thể tự cân nhắc nó theo hoàn cảnh của mình.",
    source: "Nguồn: sách Bài Tập Chiến Lược Ngách, Trịnh Văn Mạnh, NXB Phụ nữ Việt Nam (2020). Nội dung giáo dục từ sách, không phải lời khuyên đầu tư cá nhân và không phải lời mời mua bán. Mỗi người tự quyết định theo hoàn cảnh của mình.",
    back: "#/kien-thuc", backLabel: "Quay lại Kiến thức",
  },
  "tu-duy-nha-dau-tu-chi-phi-chim": {
    image: "11-thu-vien-chi-phi-chim01.png", captext: "Hình ảnh minh họa",
    tag: "Kiến thức · Thư viện Vova", date: "Ngày 1 tháng 12 năm 2026", title: "Bạn đang ôm một mã lỗ và chỉ chờ nó về bờ? Chuyện căn nhà 450.000 đô nói giùm nỗi lòng đó",
    intro: "Có một cặp vợ chồng không chịu bán nhà vì giá bán thấp hơn giá mua, và phải trả giá bằng nhiều năm đi làm xa mệt mỏi. Nhiều nhà đầu tư cũng làm vậy với những mã đang lỗ.",
    body: "<p>Bạn có mã nào đang lỗ, nhìn vào là khó chịu nhưng vẫn không nỡ bán? Trong đầu có một câu quen thuộc: thôi để nó về giá vốn rồi tính.</p><p>Mình hiểu cảm giác đó. Nhìn thẳng vào con số lỗ rất đau. Bạn không yếu đuối vì điều đó, nhiều người cũng vậy.</p><p>Cuốn Tư Duy Như Những Nhà Đầu Tư Vĩ Đại của Colin Nicholson kể một chuyện đời thường để giải thích.</p><p>Jason và Dianne mua nhà cách đây mười năm giá 450.000 đô. Từ đó họ có thêm bốn đứa con, nhà chật. Jason đổi việc, chỗ làm cách nhà rất xa, đi lại tốn tiền và mệt. Cả hai quyết định bán nhà để chuyển đến gần chỗ làm. Sau nhiều tháng, giá tốt nhất họ nhận được là 410.000 đô, mức môi giới bảo là hợp lý.</p><p>Dianne muốn bán ngay. Jason không chịu, vì thấp hơn 450.000 đô anh đã mua. Họ không bán, chọn mở rộng căn nhà và tiếp tục những chuyến đi xa mệt mỏi suốt nhiều năm.</p><p>Tác giả gọi đây là ngụy biện chi phí chìm: số tiền đã bỏ ra không lấy lại được, nhưng vẫn kéo ta ra khỏi quyết định hợp lý. Ông viết rằng ta chỉ tác động được từ hôm nay trở đi. Quá khứ không đổi, tương lai thì có thể.</p><p>Trong đầu tư, giá đã mua là chi phí chìm. Thị trường không biết giá vốn của bạn. Trong sách, ông đưa ra ba cách nhìn lựa chọn với một khoản đang lỗ: giữ và hy vọng gỡ vốn, bán và chuyển sang cơ hội khác, hoặc bán và giữ tiền chờ cơ hội. Ông cho rằng cách đầu tiên chính là cái bẫy chi phí chìm. Đây là quan điểm của tác giả, không phải khuyến nghị cho riêng ai.</p><p>Tin nhẹ lòng: nhận ra mình đang mắc bẫy này đã là bước đầu. Nhiều nhà đầu tư giỏi cũng từng mắc.</p><h3>Một câu hỏi bạn có thể tự hỏi (đây là gợi ý của người viết bài, không phải của sách):</h3><ul><li>Nếu hôm nay mình chưa có thứ này, mình có chọn nó không? Nếu câu trả lời là không, vì sao mình vẫn giữ?</li></ul>",
    takeaway: "Nhận định: Tiền đã mất không quay lại chỉ vì mình ngồi chờ. Hỏi mình đang nhìn về phía trước hay đang nhìn về giá cũ, đó là điều quan trọng.",
    source: "Nguồn: sách Tư Duy Như Những Nhà Đầu Tư Vĩ Đại (Think Like Great Investors), Colin Nicholson, dịch Nguyễn Quốc Đạt, NXB Tài Chính (2020), chương 13. Nội dung giáo dục từ sách, không phải lời khuyên đầu tư cá nhân và không phải lời mời mua bán. Mỗi người tự quyết định theo hoàn cảnh của mình.",
    back: "#/kien-thuc", backLabel: "Quay lại Kiến thức",
  },
  "don-bay-ky-quy": {
    image: "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5a/Bloomberg_Terminal_and_keyboard.JPG/1280px-Bloomberg_Terminal_and_keyboard.JPG", credit: "https://commons.wikimedia.org/wiki/File:Bloomberg_Terminal_and_keyboard.JPG", captext: "Màn hình giao dịch Bloomberg Terminal",
    tag: "Kiến thức · Khái niệm cơ bản", date: "Ngày 18 tháng 11 năm 2026", title: "Đòn bẩy và ký quỹ: vì sao tài khoản có thể về 0 nhanh",
    intro: "Đòn bẩy cho phép đánh một lệnh lớn hơn nhiều lần số vốn thật. Nghe hấp dẫn, cho đến khi mình hiểu vì sao tài khoản có thể về 0 rất nhanh. Bài này giải thích bằng lời thường, kèm ví dụ dễ hình dung.",
    body: `
      <p>Bạn có từng thấy một lệnh lãi gấp đôi chỉ trong vài giờ và nghĩ: nếu lúc đó mình đánh mạnh hơn thì sao? Cảm giác đó rất thật, và đòn bẩy được tạo ra để đáp ứng đúng cảm giác đó.</p>
      <p>Đòn bẩy là gì? Nói đơn giản, sàn cho mình vay tiền để mở một vị thế lớn hơn số vốn mình bỏ ra. Phần vốn thật mình bỏ gọi là ký quỹ. Ví dụ bỏ 100 đô, dùng đòn bẩy 10 lần, mình đang cầm một vị thế 1.000 đô.</p>
      <p>Nghe hay đấy. Nhưng cả lãi và lỗ đều tính trên con số 1.000 đô đó, không phải trên 100 đô. Giá đi đúng hướng 10%, mình lãi gần gấp đôi vốn. Giá đi ngược khoảng 10%, phần ký quỹ gần như mất hết, trước cả khi tính phí.</p>
      <p>Đến đây xuất hiện một từ quan trọng: thanh lý. Khi khoản lỗ ăn gần hết ký quỹ, sàn không chờ mình quyết định nữa. Sàn tự đóng lệnh để lấy lại tiền vay. Tài khoản về gần bằng không, dù giá chỉ sau đó vài phút lại quay đầu đi đúng hướng mình chọn. Lệnh đã đóng thì không quay lại cùng giá.</p>
      <p>Đó là lý do đòn bẩy cao làm tài khoản có thể về 0 rất nhanh, ngay cả khi mình đoán đúng xu hướng. Giá hiếm khi đi một đường thẳng. Nó rung lắc trên đường đi, và chỉ cần rung đủ mạnh, người đòn bẩy cao bị loại trước khi câu chuyện của họ kịp đúng.</p>
      <p>Cần nói rõ: đòn bẩy không làm mình giỏi hơn hay đoán đúng hơn. Nó chỉ đổi một thứ, đó là mức giá mà mình bị loại khỏi cuộc chơi. Đòn bẩy càng cao, biên sai lầm càng nhỏ.</p>
      <p>Điểm nhẹ lòng: quyết định dùng hay không dùng đòn bẩy, và dùng bao nhiêu, là một lựa chọn mình làm được bằng cái đầu lạnh, trước khi bấm nút. Không cần tài năng, chỉ cần thành thật với khả năng chịu đựng của mình.</p>
      <h3>Một câu hỏi để tự nhìn lại mình (đây là gợi ý của người viết bài, không phải lời khuyên mua bán):</h3>
      <ul>
        <li>Với mức đòn bẩy mình đang dùng, giá chỉ cần đi ngược bao nhiêu phần trăm thì mình bị thanh lý? Mình đã từng thấy nó rung mạnh đến thế chưa?</li>
      </ul>`,
    takeaway: "Nhận định: đòn bẩy không đổi xác suất thắng, nó chỉ đổi mức giá mình bị loại khỏi cuộc chơi. Đòn bẩy càng cao thì biên sai càng nhỏ.",
    source: "Nội dung giáo dục, không phải khuyến nghị đầu tư. Ví dụ là minh họa, chưa tính phí và chênh lệch giá. Tham khảo khái niệm: <a href=\"https://www.investopedia.com/terms/l/leverage.asp\" target=\"_blank\" rel=\"noopener\">Investopedia</a> (đòn bẩy tài chính khuếch đại cả lãi lẫn lỗ).",
    back: "#/kien-thuc", backLabel: "Quay lại Kiến thức",
  },
  "quan-tri-rui-ro": {
    image: "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fe/Frankfurt_am_Main%2C_Skulptur_-Bulle_%26_B%C3%A4r-_--_2015_--_6760.jpg/1280px-Frankfurt_am_Main%2C_Skulptur_-Bulle_%26_B%C3%A4r-_--_2015_--_6760.jpg", credit: "https://commons.wikimedia.org/wiki/File:Frankfurt_am_Main,_Skulptur_-Bulle_%26_B%C3%A4r-_--_2015_--_6760.jpg", captext: "Tượng Bull & Bär trước sở chứng khoán Frankfurt",
    tag: "Kiến thức · Khái niệm cơ bản", date: "Ngày 18 tháng 11 năm 2026", title: "Quản trị rủi ro: quyết định mức lỗ trước khi vào lệnh",
    intro: "Người mới thường hỏi lệnh này lãi bao nhiêu. Người giữ được vốn lâu lại hỏi trước một câu khác: lệnh này mình chấp nhận mất bao nhiêu? Bài này nói về bốn việc nên làm trước khi bấm nút.",
    body: `
      <p>Hồi mới vào thị trường, câu hỏi trong đầu mình thường là: lệnh này lãi được bao nhiêu? Người giữ được tiền lâu năm lại hỏi một câu khác trước: lệnh này mình chấp nhận mất bao nhiêu?</p>
      <p>Nghe như đổi chỗ chơi chữ, nhưng đó là hai cách chơi khác hẳn nhau. Người nghĩ về lãi trước thường vào lệnh to khi hưng phấn và nhỏ khi sợ hãi. Người nghĩ về mức lỗ trước làm ngược lại: họ quyết định mức lỗ chấp nhận được, rồi mới tính ra khối lượng lệnh. Mức lỗ quyết định khối lượng, không phải ngược lại.</p>
      <p>Làm thế nào cho cụ thể? Bốn việc, viết ra được trước khi bấm nút:</p>
      <ul>
        <li>Chọn mức lỗ tối đa mỗi lệnh theo phần trăm vốn mà mình thật sự chịu được. Nhiều người dùng một con số nhỏ, nhưng đây là lựa chọn cá nhân, không phải quy tắc chung.</li>
        <li>Xác định điểm sai của ý tưởng: giá đi tới đâu thì ý tưởng của mình sai. Đó là điểm dừng lỗ, và nó phải có trước khi vào lệnh, không phải nghĩ ra trong lúc đang lỗ.</li>
        <li>Hiểu tỷ lệ lời lỗ cho đúng. Ví dụ mục tiêu lãi gấp 3 lần mức lỗ nghe rất hay, nhưng với tỷ lệ đó, mình phải thắng khoảng 25% số lệnh mới hòa vốn trước phí. Con số đẹp không đảm bảo có lãi.</li>
        <li>Ghi nhật ký từng lệnh: lý do vào, điểm sai, kết quả, và cảm xúc lúc đó. Cái cuối nghe thừa, nhưng chính nó cho mình thấy mình hay sai khi đang ở trạng thái nào.</li>
      </ul>
      <p>Quan điểm của kênh Vova: quản trị vốn là điều quan trọng nhất, coi nó như chén thánh duy nhất. Đây là quan điểm của kênh, không phải bảo đảm kết quả.</p>
      <p>Điểm nhẹ lòng: một quy tắc rõ ràng viết ra trước khi vào lệnh có giá trị hơn một dự đoán tự tin. Dự đoán có thể sai, và thường xuyên sai. Quy tắc giúp mình sống sót qua những lần sai đó, để còn tiền mà chơi ván đúng.</p>
      <h3>Một câu hỏi để tự nhìn lại mình (đây là gợi ý của người viết bài, không phải lời khuyên mua bán):</h3>
      <ul>
        <li>Lệnh gần nhất của mình: mình đã biết trước mình chấp nhận mất bao nhiêu chưa, hay chỉ biết mình muốn lãi bao nhiêu?</li>
      </ul>`,
    takeaway: "Nhận định: một quy tắc rõ ràng viết ra trước khi vào lệnh có giá trị hơn một dự đoán tự tin. Dự đoán có thể sai, quy tắc giúp mình sống sót khi sai.",
    source: "Nội dung giáo dục, không phải khuyến nghị mua bán hay phân bổ vốn. Tham khảo khái niệm: <a href=\"https://www.investopedia.com/terms/r/riskrewardratio.asp\" target=\"_blank\" rel=\"noopener\">Investopedia</a> (tỷ lệ rủi ro trên lợi nhuận, mốc tham khảo phổ biến 1:3).",
    back: "#/kien-thuc", backLabel: "Quay lại Kiến thức",
  },
};

function articleHTML(key) {
  const a = ARTICLES[key];
  return `<div class="article-grid" style="margin-top:36px">
    <div class="article">
      <span class="tag">${a.tag}</span>
      <h2 class="title">${a.title}</h2>
      <p class="byline">When Lambo Vova · ${a.date}</p>
      <p class="intro">${a.intro}</p>
      ${a.image ? `<figure class="leadfig"><img class="lead" src="${esc(a.image)}" alt="${esc(a.captext || "Minh họa")}">${(a.captext || a.credit) ? `<figcaption>${a.captext ? esc(a.captext) : ""}${a.credit ? (a.captext ? " · " : "") + `Ảnh: <a href="${esc(a.credit)}" target="_blank" rel="noopener">${esc(a.creditlabel || "Wikimedia Commons")}</a>${a.imageLicense ? ` · <a href="${esc(a.imageLicense)}" target="_blank" rel="noopener">Giấy phép ảnh</a>` : ""}` : ""}</figcaption>` : ""}</figure>` : ""}
      ${a.body}
      <div class="takeaway">${a.takeaway}</div>
      <p class="source">${a.source}</p>
      <a class="back" href="${a.back}">← ${a.backLabel}</a>
    </div>
    ${promoHTML()}
  </div>`;
}

/* ---------- Routes ---------- */
let currentRoute = "home";

function renderHomeMarket() {
  const el = document.getElementById("home-market");
  if (el) el.innerHTML = marketTableHTML(5);
}
function renderMarketTable() {
  const el = document.getElementById("market-table");
  if (el) el.innerHTML = marketTableHTML(0);
  const b = document.getElementById("market-bars");
  if (b) b.innerHTML = barsHTML();
}

const VIDEO_ID = "lYPGX4-Kj48";
function promoHTML() {
  return `<aside class="promo">
    <p class="label">Quảng bá</p>
    <p class="pname">Kênh YouTube When Lambo Vova</p>
    <p class="desc">Video ngắn mỗi ngày: tin nóng gắn với chart cặp …/USD, bài học từ các cú sập lịch sử. Xem video xong quay lại đây đọc số liệu cho kỹ.</p>
    <a class="thumb" href="${DAILY_VIEW_VIDEO}" target="_blank" rel="noopener">
      <img src="https://i.ytimg.com/vi/${VIDEO_ID}/hqdefault.jpg" alt="Video nhận định phiên 9/11/2026 trên kênh When Lambo Vova">
    </a>
    <a class="btn" href="${CHANNEL_URL}" target="_blank" rel="noopener">Xem kênh</a>
    <p class="pnote">Ô này là quảng bá của chính trang, không phải quảng cáo bên thứ ba.</p>
  </aside>`;
}
function promoBandHTML() {
  return `<div class="promo-band">
    <div class="promo-band-inner">
      <a class="thumb" href="${DAILY_VIEW_VIDEO}" target="_blank" rel="noopener">
        <img src="https://i.ytimg.com/vi/${VIDEO_ID}/hqdefault.jpg" alt="Video nhận định phiên 9/11/2026 trên kênh When Lambo Vova">
      </a>
      <div>
        <p class="label">Quảng bá · Kênh YouTube</p>
        <h2 class="section">Video mới: nhận định phiên 9/11</h2>
        <p class="section-sub">Vàng, Bitcoin, Ethereum — xem trên kênh When Lambo Vova, rồi đọc lại số liệu ở đây. Trang không chạy quảng cáo bên ngoài; ô này quảng bá kênh của chính mình.</p>
        <a class="btn" href="${CHANNEL_URL}" target="_blank" rel="noopener">Xem kênh When Lambo Vova</a>
      </div>
    </div>
  </div>`;
}

const PAGES = {
  demo: () => demoPageHTML(),
  home: () => `
    <section class="hero blk">
      <div>
        <p class="dateline">${new Date().toLocaleDateString("vi-VN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
        <h2 class="big">Đọc thị trường <em>cho bớt mơ hồ.</em></h2>
        <p class="standfirst">Đây là nhật ký của When Lambo Vova. Giá đang chạy ở ngay trên, chart chỉ vẽ một bộ chỉ báo duy nhất mình dùng thật, còn bài viết là những lần thị trường dạy mình một bài học. Không điểm vào, không hứa hướng đi — chỉ dữ liệu và cách đọc. Sứ mệnh của trang: trang bị đủ nguyên liệu cho chef nhà đầu tư — tin tức và phân tích cơ bản, công cụ và kiến thức kỹ thuật, tâm lý thị trường hiện trạng, bài học từ quá khứ. Không lời khuyên mua bán.</p>
        <p class="byline">When Lambo Vova · Bài do Vova soạn từ dữ liệu lịch sử</p>
      </div>
      <figure>
        <img src="photo-markets.jpg" alt="Màn hình bảng giá thị trường trên điện thoại">
        <figcaption>Bảng giá buổi sáng qua điện thoại · Ảnh: Unsplash</figcaption>
      </figure>
    </section>
    <hr class="rule">
    <section class="blk blk--alt">
      <div class="wrap-inner">
      <p class="label">Thị trường</p>
      <h2 class="section">Hôm nay giá thế nào</h2>
      <p class="section-sub">Giá trực tiếp các cặp chính, quy về …/USD. Tự cập nhật mỗi 90 giây.</p>
      <div id="home-market">${marketTableHTML(5)}</div>
      <a class="btn ghost" href="#/bang-gia">Mở bảng giá đầy đủ</a>
      </div>
    </section>
    <section class="blk">
      <p class="label">Mới đăng</p>
      <h2 class="section">Bài mới trên trang</h2>
      <p class="section-sub">Mỗi bài kết lại bằng một điều đúc kết, kiểm chứng được trên chart.</p>
      <div class="article-list">
        <a class="article-item has-thumb" href="#/bai/nhan-dinh-24-11"><span class="idx">01</span><img class="thumb" src="https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d2/Bitcoin_on_Laptop_Keyboard.jpg/1280px-Bitcoin_on_Laptop_Keyboard.jpg" alt="" loading="lazy"><span><span class="tag">Tin tức · Nhận định</span><h3>Nhận định sáng 24/11: Phố Wall bật mạnh, Bitcoin chưa theo kịp, VN-Index chờ dòng tiền</h3><p>Số liệu thật sáng thứ Hai: BTC quanh 60.900 USD sau đáy 55.130, RSI 19, khối ngoại bán ròng 3.300 tỷ tuần trước.</p></span></a>
      </div>
    </section>
    ${promoBandHTML()}`,
  "thi-truong": () => `
    <section class="blk" style="margin-top:40px">
      <p class="label">Thị trường</p>
      <h2 class="section">Bảng giá 24 giờ</h2>
      <div id="market-table">${marketTableHTML(0)}</div>
      <div id="market-bars">${barsHTML()}</div>
    </section>
    <section class="blk">
      <p class="label">Chart</p>
      <h2 class="section">BTC/USD, khung ngày</h2>
      <p class="section-sub">Đúng một bộ chỉ báo: MA 20/50/65/200, EMA 21/34/89/200, Bollinger (21, 2), RSI 14.</p>
      <div class="chart-box">
        <div class="legend">
          <span style="--c:#211d19">BTC/USD</span>
          <span style="--c:#2e86de">MA 20</span>
          <span style="--c:#8e44ad">MA 50</span>
          <span style="--c:#a2543f">MA 200</span>
          <span style="--c:#cbb26a">Bollinger (21, 2)</span>
        </div>
        <div id="chart-area"><p class="muted">Đang tải nến ngày và tính chỉ báo…</p></div>
        <canvas id="chart"></canvas>
        <canvas id="rsi"></canvas>
        <p class="table-note">Nguồn: giá BTC/USD theo ngày, tổng hợp nhiều sàn từ dữ liệu công khai. Số liệu một nguồn tổng hợp không thay chart của từng sàn cụ thể.</p>
      </div>
      <div class="facts" id="facts"></div>
      <div class="note">Đọc theo đúng bộ cố định: giá đang ở đâu so với từng đường MA và EMA, RSI ở vùng nào, giá nằm trên hay dưới đường giữa Bollinger. Trang chỉ mô tả trạng thái, không kết luận thay người xem.</div>
    </section>
    ${promoBandHTML()}`,
  "tin-tuc": () => `
    <section class="blk" style="margin-top:40px">
      <p class="label">Thị trường</p>
      <h2 class="section">Tin tức mới nhất</h2>
      <p class="section-sub">Các bài mới là nhận định tự viết của When Lambo Vova, tham khảo thông tin từ các nguồn có ghi tên. Nội dung chỉ để tham khảo, không phải lời khuyên đầu tư.</p>
      <p class="label" style="margin-top:18px">Mục tiêu 3 bài nhận định mỗi ngày, ưu tiên chất lượng</p>
      <div id="news-cats" style="display:flex;flex-wrap:wrap;gap:8px;margin:4px 0 16px"></div>
      <div class="article-list" id="news-auto"><p class="muted">Đang tải tin…</p></div>
      <p class="label" style="margin-top:18px">Bài nhận định của Vova</p>
      <div class="article-list">
        <a class="article-item has-thumb" href="#/bai/nhan-dinh-24-11"><span class="idx">01</span><img class="thumb" src="https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d2/Bitcoin_on_Laptop_Keyboard.jpg/1280px-Bitcoin_on_Laptop_Keyboard.jpg" alt="" loading="lazy"><span><span class="tag">Nhận định · Bản sáng 24/11</span><h3>Nhận định sáng 24/11: Phố Wall bật mạnh, Bitcoin chưa theo kịp, VN-Index chờ dòng tiền</h3><p>Số liệu thật, giờ thật, nguồn rõ. Không điểm vào, không hứa hướng đi.</p></span></a>
      </div>
    </section>
    ${promoBandHTML()}`,
  "tam-ly": () => `<section class="blk" style="margin-top:40px"><p class="label">Tâm lý thị trường</p><h2 class="section">Tham lam hay sợ hãi, ở từng thị trường</h2><p class="section-sub">Crypto, chứng khoán Mỹ, chứng khoán Việt Nam, vàng và bạc. Mỗi thước đo có cách tính và ngày dữ liệu riêng, không so ngang điểm số để chọn mua bán.</p><p class="source">Kiểm nguồn 28/11/2026 · Chỉ số tổng hợp là thước đo gián tiếp, không phải cảm xúc của mọi nhà đầu tư. Nguồn chậm được ghi rõ trên từng thẻ.</p><div class="sentiment-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr));gap:20px;margin:26px 0"><section class="sentiment-card" data-sentiment="crypto"><p class="label">Crypto</p><svg class="sentiment-gauge" viewBox="0 0 320 235" role="img" aria-label="Đồng hồ tâm lý 10 trên 100"><title>Đồng hồ tâm lý: 10/100</title><path d="M51.94,189.33 A115,115 0 0 1 65.80,84.04" fill="none" stroke="#b65e51" stroke-width="22"/><path d="M65.80,84.04 A115,115 0 0 1 138.06,37.11" fill="none" stroke="#cb9861" stroke-width="22"/><path d="M138.06,37.11 A115,115 0 0 1 181.94,37.11" fill="none" stroke="#c7bb83" stroke-width="22"/><path d="M181.94,37.11 A115,115 0 0 1 254.20,84.04" fill="none" stroke="#98ae83" stroke-width="22"/><path d="M254.20,84.04 A115,115 0 0 1 268.06,189.33" fill="none" stroke="#609584" stroke-width="22"/><text x="28.44" y="201.88" text-anchor="middle" fill="currentColor" font-size="11">0</text><text x="45.32" y="73.70" text-anchor="middle" fill="currentColor" font-size="11">25</text><text x="160.00" y="14.00" text-anchor="middle" fill="currentColor" font-size="11">50</text><text x="274.68" y="73.70" text-anchor="middle" fill="currentColor" font-size="11">75</text><text x="291.56" y="201.88" text-anchor="middle" fill="currentColor" font-size="11">100</text><line x1="160" y1="150" x2="55.06" y2="146.34" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="160" cy="150" r="7" fill="currentColor"/><text x="30" y="226" fill="currentColor" font-size="11">Sợ hãi</text><text x="290" y="226" text-anchor="end" fill="currentColor" font-size="11">Tham lam</text></svg><div class="gauge-score"><h3 style="font-size:32px;margin:8px 0">10<small style="font-size:14px"> /100</small></h3><strong>Sợ hãi tột độ</strong></div><p style="font-size:12px;line-height:1.7">Mốc dữ liệu: 28/11/2026 UTC</p><p style="font-size:12px;line-height:1.7">Chỉ số crypto do Alternative.me công bố. Không đại diện chứng khoán hoặc kim loại.</p><a href="https://alternative.me/crypto/fear-and-greed-index/" target="_blank" rel="noopener">Nguồn: Alternative.me</a></section><section class="sentiment-card" data-sentiment="us"><p class="label">Chứng khoán Mỹ</p><svg class="sentiment-gauge" viewBox="0 0 320 235" role="img" aria-label="Đồng hồ tâm lý 24,89 trên 100"><title>Đồng hồ tâm lý: 24,89/100</title><path d="M51.94,189.33 A115,115 0 0 1 65.80,84.04" fill="none" stroke="#b65e51" stroke-width="22"/><path d="M65.80,84.04 A115,115 0 0 1 138.06,37.11" fill="none" stroke="#cb9861" stroke-width="22"/><path d="M138.06,37.11 A115,115 0 0 1 181.94,37.11" fill="none" stroke="#c7bb83" stroke-width="22"/><path d="M181.94,37.11 A115,115 0 0 1 254.20,84.04" fill="none" stroke="#98ae83" stroke-width="22"/><path d="M254.20,84.04 A115,115 0 0 1 268.06,189.33" fill="none" stroke="#609584" stroke-width="22"/><text x="28.44" y="201.88" text-anchor="middle" fill="currentColor" font-size="11">0</text><text x="45.32" y="73.70" text-anchor="middle" fill="currentColor" font-size="11">25</text><text x="160.00" y="14.00" text-anchor="middle" fill="currentColor" font-size="11">50</text><text x="274.68" y="73.70" text-anchor="middle" fill="currentColor" font-size="11">75</text><text x="291.56" y="201.88" text-anchor="middle" fill="currentColor" font-size="11">100</text><line x1="160" y1="150" x2="73.74" y2="90.14" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="160" cy="150" r="7" fill="currentColor"/><text x="30" y="226" fill="currentColor" font-size="11">Sợ hãi</text><text x="290" y="226" text-anchor="end" fill="currentColor" font-size="11">Tham lam</text></svg><div class="gauge-score"><h3 style="font-size:32px;margin:8px 0">24,89<small style="font-size:14px"> /100</small></h3><strong>Sợ hãi tột độ</strong></div><p style="font-size:12px;line-height:1.7">Mốc dữ liệu: 27/11/2026 23:59:59 UTC</p><p style="font-size:12px;line-height:1.7">Điểm gốc 24,8857, chưa làm tròn thành 25 để đổi nhóm. Chỉ số tổng hợp 7 thành phần, không phải chỉ số riêng Nasdaq.</p><a href="https://www.cnn.com/markets/fear-and-greed" target="_blank" rel="noopener">Nguồn: CNN Fear & Greed</a></section><section class="sentiment-card" data-sentiment="vn"><p class="label">Chứng khoán Việt Nam</p><svg class="sentiment-gauge" viewBox="0 0 320 235" role="img" aria-label="Đồng hồ tâm lý 36 trên 100"><title>Đồng hồ tâm lý: 36/100</title><path d="M51.94,189.33 A115,115 0 0 1 65.80,84.04" fill="none" stroke="#b65e51" stroke-width="22"/><path d="M65.80,84.04 A115,115 0 0 1 138.06,37.11" fill="none" stroke="#cb9861" stroke-width="22"/><path d="M138.06,37.11 A115,115 0 0 1 181.94,37.11" fill="none" stroke="#c7bb83" stroke-width="22"/><path d="M181.94,37.11 A115,115 0 0 1 254.20,84.04" fill="none" stroke="#98ae83" stroke-width="22"/><path d="M254.20,84.04 A115,115 0 0 1 268.06,189.33" fill="none" stroke="#609584" stroke-width="22"/><text x="28.44" y="201.88" text-anchor="middle" fill="currentColor" font-size="11">0</text><text x="45.32" y="73.70" text-anchor="middle" fill="currentColor" font-size="11">25</text><text x="160.00" y="14.00" text-anchor="middle" fill="currentColor" font-size="11">50</text><text x="274.68" y="73.70" text-anchor="middle" fill="currentColor" font-size="11">75</text><text x="291.56" y="201.88" text-anchor="middle" fill="currentColor" font-size="11">100</text><line x1="160" y1="150" x2="106.24" y2="59.81" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="160" cy="150" r="7" fill="currentColor"/><text x="30" y="226" fill="currentColor" font-size="11">Sợ hãi</text><text x="290" y="226" text-anchor="end" fill="currentColor" font-size="11">Tham lam</text></svg><div class="gauge-score"><h3 style="font-size:32px;margin:8px 0">36<small style="font-size:14px"> /100</small></h3><strong>Sợ hãi</strong></div><p style="font-size:12px;line-height:1.7">Mốc dữ liệu: Nguồn ghi cập nhật 5 ngày trước khi kiểm 28/11/2026</p><p style="font-size:12px;line-height:1.7">Chỉ số riêng của Stag cho chứng khoán Việt Nam. Dữ liệu nguồn đang chậm, không gọi là số của phiên hôm nay; không phải chỉ số do HOSE công bố.</p><a href="https://platform.stag.vn/fear-greed-index" target="_blank" rel="noopener">Nguồn: Stag Fear Greed Index</a></section><section class="sentiment-card" data-sentiment="gold"><p class="label">Vàng quốc tế</p><svg class="sentiment-gauge" viewBox="0 0 320 235" role="img" aria-label="Đồng hồ tâm lý 16 trên 100"><title>Đồng hồ tâm lý: 16/100</title><path d="M51.94,189.33 A115,115 0 0 1 65.80,84.04" fill="none" stroke="#b65e51" stroke-width="22"/><path d="M65.80,84.04 A115,115 0 0 1 138.06,37.11" fill="none" stroke="#cb9861" stroke-width="22"/><path d="M138.06,37.11 A115,115 0 0 1 181.94,37.11" fill="none" stroke="#c7bb83" stroke-width="22"/><path d="M181.94,37.11 A115,115 0 0 1 254.20,84.04" fill="none" stroke="#98ae83" stroke-width="22"/><path d="M254.20,84.04 A115,115 0 0 1 268.06,189.33" fill="none" stroke="#609584" stroke-width="22"/><text x="28.44" y="201.88" text-anchor="middle" fill="currentColor" font-size="11">0</text><text x="45.32" y="73.70" text-anchor="middle" fill="currentColor" font-size="11">25</text><text x="160.00" y="14.00" text-anchor="middle" fill="currentColor" font-size="11">50</text><text x="274.68" y="73.70" text-anchor="middle" fill="currentColor" font-size="11">75</text><text x="291.56" y="201.88" text-anchor="middle" fill="currentColor" font-size="11">100</text><line x1="160" y1="150" x2="58.67" y2="122.47" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="160" cy="150" r="7" fill="currentColor"/><text x="30" y="226" fill="currentColor" font-size="11">Sợ hãi</text><text x="290" y="226" text-anchor="end" fill="currentColor" font-size="11">Tham lam</text></svg><div class="gauge-score"><h3 style="font-size:32px;margin:8px 0">16<small style="font-size:14px"> /100</small></h3><strong>Sợ hãi tột độ</strong></div><p style="font-size:12px;line-height:1.7">Mốc dữ liệu: 26/11/2026</p><p style="font-size:12px;line-height:1.7">Chỉ số do Amsflow tự tính từ dữ liệu giá, dùng làm thước đo thay thế (proxy). Không phải chỉ số CNN hay khảo sát mọi người mua vàng; không đại diện giá vàng trong nước.</p><a href="https://amsflow.com/data-reports/sentiment/gold" target="_blank" rel="noopener">Nguồn: Amsflow Gold Fear & Greed</a></section><section class="sentiment-card" data-sentiment="silver"><p class="label">Bạc quốc tế</p><svg class="sentiment-gauge" viewBox="0 0 320 235" role="img" aria-label="Đồng hồ tâm lý 21 trên 100"><title>Đồng hồ tâm lý: 21/100</title><path d="M51.94,189.33 A115,115 0 0 1 65.80,84.04" fill="none" stroke="#b65e51" stroke-width="22"/><path d="M65.80,84.04 A115,115 0 0 1 138.06,37.11" fill="none" stroke="#cb9861" stroke-width="22"/><path d="M138.06,37.11 A115,115 0 0 1 181.94,37.11" fill="none" stroke="#c7bb83" stroke-width="22"/><path d="M181.94,37.11 A115,115 0 0 1 254.20,84.04" fill="none" stroke="#98ae83" stroke-width="22"/><path d="M254.20,84.04 A115,115 0 0 1 268.06,189.33" fill="none" stroke="#609584" stroke-width="22"/><text x="28.44" y="201.88" text-anchor="middle" fill="currentColor" font-size="11">0</text><text x="45.32" y="73.70" text-anchor="middle" fill="currentColor" font-size="11">25</text><text x="160.00" y="14.00" text-anchor="middle" fill="currentColor" font-size="11">50</text><text x="274.68" y="73.70" text-anchor="middle" fill="currentColor" font-size="11">75</text><text x="291.56" y="201.88" text-anchor="middle" fill="currentColor" font-size="11">100</text><line x1="160" y1="150" x2="65.79" y2="103.64" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="160" cy="150" r="7" fill="currentColor"/><text x="30" y="226" fill="currentColor" font-size="11">Sợ hãi</text><text x="290" y="226" text-anchor="end" fill="currentColor" font-size="11">Tham lam</text></svg><div class="gauge-score"><h3 style="font-size:32px;margin:8px 0">21<small style="font-size:14px"> /100</small></h3><strong>Sợ hãi tột độ</strong></div><p style="font-size:12px;line-height:1.7">Mốc dữ liệu: 23/11/2026</p><p style="font-size:12px;line-height:1.7">Chỉ số riêng từ dữ liệu giá của Amsflow, dùng làm proxy. Nguồn bạc đang chậm, không coi đây là số ngày 28/11; không phải chỉ số chính thức toàn thị trường.</p><a href="https://amsflow.com/data-reports/sentiment/silver" target="_blank" rel="noopener">Nguồn: Amsflow Silver Fear & Greed</a></section></div><p>Điểm thấp không bảo đảm tạo đáy, điểm cao không bảo đảm sắp giảm. Quản trị vốn là chén thánh duy nhất, volume vào lệnh không chạy theo một con số tâm lý.</p><p class="source">Dữ liệu tham khảo, không phải lời khuyên đầu tư. Vàng và bạc dùng chỉ số riêng của Amsflow, không gắn nhãn là chỉ số chuẩn chung cho mọi thị trường.</p><style>.sentiment-card{padding:24px;border:1px solid var(--hairline);border-radius:12px;background:var(--paper-2)}.sentiment-card a{font-size:12px}.sentiment-gauge{display:block;width:100%;max-width:340px;margin:22px auto 0;color:var(--ink);overflow:visible}.gauge-score{text-align:center;margin:0 0 24px}.sentiment-card .gauge-score h3{font-variant-numeric:tabular-nums}.sentiment-card p{overflow-wrap:anywhere}</style></section>`,
  "bai-hoc": () => `
    <section class="blk" style="margin-top:40px">
      <p class="label">Bài học quá khứ</p>
      <h2 class="section">Bài học từ lịch sử thị trường</h2>
      <p class="section-sub">Những cú sập thật, số liệu thật, nguồn ghi rõ. Đọc để nhớ, vì thị trường không có nút hoàn tác.</p>
      <div class="article-list">
        <a class="article-item has-thumb" href="#/bai/flash-crash-2020"><span class="idx">01</span><img class="thumb" src="https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d2/Bitcoin_on_Laptop_Keyboard.jpg/1280px-Bitcoin_on_Laptop_Keyboard.jpg" alt="" loading="lazy"><span><span class="tag">Bài học quá khứ</span><h3>12/3/2020: ngày Bitcoin mất gần nửa giá trị</h3><p>Đòn bẩy, thanh khoản, và vì sao không có cái đáy nào an toàn cả.</p></span></a>
        <a class="article-item has-thumb" href="#/bai/ftx-2022"><span class="idx">02</span><img class="thumb" src="https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a0/Sam_Bankman-Fried.png/1280px-Sam_Bankman-Fried.png" alt="" loading="lazy"><span><span class="tag">Bài học quá khứ</span><h3>FTX sập: khi niềm tin vào sàn là rủi ro lớn nhất</h3><p>Tháng 11/2022, từ bài báo về Alameda tới tờ đơn phá sản.</p></span></a>
        <a class="article-item has-thumb" href="#/bai/btc-2021-05"><span class="idx">03</span><img class="thumb" src="https://upload.wikimedia.org/wikipedia/commons/e/e4/Holding_Bitcoin_cryptocurrency_coin.jpg" alt="" loading="lazy"><span><span class="tag">Bài học quá khứ</span><h3>19/5/2021: Bitcoin rơi mạnh sau đợt tăng nóng</h3><p>Thanh lý dây chuyền và tâm lý đám đông.</p></span></a>
        <a class="article-item has-thumb" href="#/bai/luna-2022"><span class="idx">04</span><img class="thumb" src="https://upload.wikimedia.org/wikipedia/commons/2/29/Do_Kwon.png" alt="" loading="lazy"><span><span class="tag">Bài học quá khứ</span><h3>LUNA và UST 5/2022: khi stablecoin mất neo</h3><p>Lãi suất cao bất thường đến từ đâu?</p></span></a>
      </div>
      <p class="section-sub" style="margin-top:18px">Mỗi tuần thêm một vụ mới. Gợi ý vụ muốn Vova mổ xẻ thì nhắn qua kênh YouTube.</p>
    </section>
    ${promoBandHTML()}`,
  "kien-thuc": () => `
    <section class="blk" style="margin-top:40px">
      <p class="label">Kiến thức</p>
      <h2 class="section">Khái niệm cơ bản</h2>
      <p class="section-sub">Những khái niệm nền để đọc chart và quản trị rủi ro. Muốn xem các vụ thật trong quá khứ thì qua mục Bài học quá khứ. Nội dung giáo dục, không phải khuyến nghị đầu tư.</p>
      <div class="article-list">
        <a class="article-item has-thumb" href="#/bai/don-bay-ky-quy"><span class="idx">01</span><img class="thumb" src="https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5a/Bloomberg_Terminal_and_keyboard.JPG/1280px-Bloomberg_Terminal_and_keyboard.JPG" alt="" loading="lazy"><span><span class="tag">Khái niệm cơ bản</span><h3>Đòn bẩy và ký quỹ</h3><p>Vì sao tài khoản có thể về 0 nhanh.</p></span></a>
        <a class="article-item has-thumb" href="#/bai/quan-tri-rui-ro"><span class="idx">02</span><img class="thumb" src="https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fe/Frankfurt_am_Main%2C_Skulptur_-Bulle_%26_B%C3%A4r-_--_2015_--_6760.jpg/1280px-Frankfurt_am_Main%2C_Skulptur_-Bulle_%26_B%C3%A4r-_--_2015_--_6760.jpg" alt="" loading="lazy"><span><span class="tag">Khái niệm cơ bản</span><h3>Quản trị rủi ro trước khi vào lệnh</h3><p>Mức lỗ quyết định khối lượng, không ngược lại.</p></span></a>
      </div>
      <h2 class="section" style="margin-top:44px">Thư viện Vova</h2>
      <p class="section-sub">Sách tài chính đã xuất bản chính thức, Vova đọc và kể lại bằng lời mình. Nội dung giáo dục, không phải khuyến nghị đầu tư.</p>
      <div class="article-list">
        <a class="article-item has-thumb" href="#/bai/tam-ly-hoc-ve-tien-read-fuscone"><span class="idx">01</span><img class="thumb" src="9-thu-vien-tam-ly-tien01.png" alt="" loading="lazy"><span><span class="tag">Thư viện Vova</span><h3>Bạn đỏ tài khoản và tự hỏi mình dốt à? Câu chuyện người quét sàn để lại 8 triệu đô sẽ làm bạn nhẹ lòng</h3><p>Ronald Read sửa xe 25 năm, quét sàn 17 năm, chết đi để lại hơn 8 triệu đô. Richard Fuscone từng học Harvard, làm giám đốc ở Merrill Lynch, rồi mất cả nhà.</p></span></a>
        <a class="article-item has-thumb" href="#/bai/bai-tap-chien-luoc-ngach"><span class="idx">02</span><img class="thumb" src="10-thu-vien-chien-luoc-ngach01.png" alt="" loading="lazy"><span><span class="tag">Thư viện Vova</span><h3>Bạn đang ôm hai chục mã mà chẳng hiểu mã nào? Một gia đình đã chọn đúng một chỗ và đứng yên đó</h3><p>Hai gia đình, cùng năm 2000, cùng một số vốn. Theo lời tác giả, hai mươi năm sau một nhà có hơn 6 tỷ cùng dòng tiền mỗi tháng, nhà kia vừa đủ mua căn chung cư. Cuốn Bài Tập Chiến Lược Ngách kể vì sao.</p></span></a>
        <a class="article-item has-thumb" href="#/bai/tu-duy-nha-dau-tu-chi-phi-chim"><span class="idx">03</span><img class="thumb" src="11-thu-vien-chi-phi-chim01.png" alt="" loading="lazy"><span><span class="tag">Thư viện Vova</span><h3>Bạn đang ôm một mã lỗ và chỉ chờ nó về bờ? Chuyện căn nhà 450.000 đô nói giùm nỗi lòng đó</h3><p>Có một cặp vợ chồng không chịu bán nhà vì giá bán thấp hơn giá mua, và phải trả giá bằng nhiều năm đi làm xa mệt mỏi. Nhiều nhà đầu tư cũng làm vậy với những mã đang lỗ.</p></span></a>
      </div>
      <h2 class="section" style="margin-top:44px">Từ điển nhanh</h2>
      <p class="section-sub">Những từ hay gặp trong video và bài viết. Nội dung giáo dục, không phải khuyến nghị đầu tư.</p>
      <div>
        <div style="padding:14px 0;border-bottom:1px solid var(--line, rgba(128,128,128,.3))"><strong>Thanh lý (liquidation)</strong><p style="margin:4px 0 0;color:var(--muted)">Sàn tự đóng vị thế khi ký quỹ không đủ duy trì.</p></div>
        <div style="padding:14px 0;border-bottom:1px solid var(--line, rgba(128,128,128,.3))"><strong>Ký quỹ (margin)</strong><p style="margin:4px 0 0;color:var(--muted)">Số vốn bỏ ra làm tài sản bảo đảm cho vị thế dùng đòn bẩy.</p></div>
        <div style="padding:14px 0;border-bottom:1px solid var(--line, rgba(128,128,128,.3))"><strong>Đòn bẩy (leverage)</strong><p style="margin:4px 0 0;color:var(--muted)">Hệ số phóng đại vị thế so với vốn. Phóng đại cả lãi lẫn lỗ.</p></div>
        <div style="padding:14px 0;border-bottom:1px solid var(--line, rgba(128,128,128,.3))"><strong>Stop-loss</strong><p style="margin:4px 0 0;color:var(--muted)">Lệnh tự đóng vị thế khi giá chạm mức sai đã định trước.</p></div>
        <div style="padding:14px 0;border-bottom:1px solid var(--line, rgba(128,128,128,.3))"><strong>RR (rủi ro/lợi nhuận)</strong><p style="margin:4px 0 0;color:var(--muted)">Tỷ lệ mức lời mục tiêu trên mức lỗ chấp nhận. Không nói gì về xác suất thắng.</p></div>
        <div style="padding:14px 0;border-bottom:1px solid var(--line, rgba(128,128,128,.3))"><strong>Thanh khoản</strong><p style="margin:4px 0 0;color:var(--muted)">Mức dễ mua bán mà không làm giá dịch chuyển nhiều.</p></div>
        <div style="padding:14px 0;border-bottom:1px solid var(--line, rgba(128,128,128,.3))"><strong>Slippage (trượt giá)</strong><p style="margin:4px 0 0;color:var(--muted)">Chênh lệch giữa giá mong muốn và giá khớp thực tế.</p></div>
        <div style="padding:14px 0;border-bottom:1px solid var(--line, rgba(128,128,128,.3))"><strong>Spread</strong><p style="margin:4px 0 0;color:var(--muted)">Chênh lệch giữa giá mua và giá bán tại cùng thời điểm.</p></div>
        <div style="padding:14px 0;border-bottom:1px solid var(--line, rgba(128,128,128,.3))"><strong>Stablecoin</strong><p style="margin:4px 0 0;color:var(--muted)">Token cố giữ giá quanh 1 USD. Cơ chế giữ neo khác nhau, rủi ro cũng khác nhau.</p></div>
        <div style="padding:14px 0;border-bottom:1px solid var(--line, rgba(128,128,128,.3))"><strong>MA (đường trung bình động)</strong><p style="margin:4px 0 0;color:var(--muted)">Đường làm mượt giá trung bình của N phiên gần nhất.</p></div>
        <div style="padding:14px 0;border-bottom:1px solid var(--line, rgba(128,128,128,.3))"><strong>RSI</strong><p style="margin:4px 0 0;color:var(--muted)">Chỉ báo dao động 0 đến 100 đo tốc độ tăng giảm gần đây. Không phải tín hiệu mua bán.</p></div>
        <div style="padding:14px 0;border-bottom:1px solid var(--line, rgba(128,128,128,.3))"><strong>FVG (vùng mất cân bằng giá)</strong><p style="margin:4px 0 0;color:var(--muted)">Khoảng trống giữa các nến. Một giả thuyết cần định nghĩa và kiểm chứng, không phải điểm đảo chiều chắc chắn.</p></div>
      </div>
    </section>
    ${promoBandHTML()}`,
  video: () => `
    <section class="blk" style="margin-top:40px">
      <p class="label">Video</p>
      <h2 class="section">Video When Lambo Vova</h2>
      <p class="section-sub">Trang web không thay kênh YouTube mà là bản chữ đi kèm: số liệu, nguồn, chart tĩnh.</p>
      <div class="article-list">
        <a class="article-item" href="${DAILY_VIEW_VIDEO}" target="_blank" rel="noopener"><span class="idx">01</span><span><span class="tag">YouTube · Nhận định</span><h3>Nhận định phiên 9/11/2026: Vàng, Bitcoin, Ethereum</h3><p>Video mẫu cho chuyên mục nhận định hằng ngày.</p></span></a>
        <a class="article-item" href="${CHANNEL_URL}" target="_blank" rel="noopener"><span class="idx">02</span><span><span class="tag">YouTube · Kênh</span><h3>Toàn bộ kênh When Lambo Vova</h3><p>Tối thiểu 5 Shorts mỗi ngày: có tin nóng thì tin nóng đi trước, không có thì rà lại lịch sử cho bài học đau.</p></span></a>
      </div>
      <h3 style="font-family:'Playfair Display',Georgia,serif;font-weight:500;font-size:19px;margin:30px 0 12px">Xem ngay bản mới nhất</h3>
      <iframe class="video-embed" src="https://www.youtube-nocookie.com/embed/${VIDEO_ID}" title="Nhận định phiên 9/11/2026 — When Lambo Vova" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
    </section>`,
  "bang-gia": () => `
    <section class="blk" style="margin-top:40px">
      <p class="label">Bảng giá</p>
      <h2 class="section">Bảng giá 24 giờ</h2>
      <p class="section-sub">Crypto, vàng và FX trên một trang. Số liệu từ nguồn công khai miễn phí, chỉ để tham khảo, không phải lời khuyên đầu tư.</p>
      <div id="market-table">${marketTableHTML(0)}</div>
      <div id="market-bars">${barsHTML()}</div>
    </section>
    <section class="blk">
      <p class="label">Chart</p>
      <h2 class="section">BTC/USD, khung ngày</h2>
      <p class="section-sub">Đúng một bộ chỉ báo: MA 20/50/65/200, EMA 21/34/89/200, Bollinger (21, 2), RSI 14.</p>
      <div class="chart-box">
        <div class="legend">
          <span style="--c:#211d19">BTC/USD</span>
          <span style="--c:#2e86de">MA 20</span>
          <span style="--c:#8e44ad">MA 50</span>
          <span style="--c:#a2543f">MA 200</span>
          <span style="--c:#cbb26a">Bollinger (21, 2)</span>
        </div>
        <div id="chart-area"><p class="muted">Đang tải nến ngày và tính chỉ báo…</p></div>
        <canvas id="chart"></canvas>
        <canvas id="rsi"></canvas>
        <p class="table-note">Nguồn: giá BTC/USD theo ngày, tổng hợp nhiều sàn từ dữ liệu công khai. Số liệu một nguồn tổng hợp không thay chart của từng sàn cụ thể.</p>
      </div>
      <div class="facts" id="facts"></div>
      <div class="note">Đọc theo đúng bộ cố định: giá đang ở đâu so với từng đường MA và EMA, RSI ở vùng nào, giá nằm trên hay dưới đường giữa Bollinger. Trang chỉ mô tả trạng thái, không kết luận thay người xem.</div>
    </section>
    <section class="blk">
      <p class="label">Giá vàng</p>
      <h2 class="section">Theo dõi giá vàng</h2>
      <p class="section-sub">Vàng thế giới tự động từ nguồn miễn phí; vàng trong nước không có nguồn API miễn phí tin cậy nên Vova cập nhật tay, ghi rõ giờ.</p>
      <div id="gold-spot"><p class="muted">Đang tải giá vàng thế giới…</p></div>
    </section>
    <section class="blk blk--alt">
      <div class="wrap-inner">
        <p class="label">Trong nước</p>
        <h2 class="section">Vàng SJC và nhẫn trơn</h2>
        <p class="section-sub">SJC, nhẫn trơn 9999, DOJI, Phú Quý — tự động từ nguồn niêm yết công khai, mỗi 30 phút.</p>
        <div id="gold-vn"><p class="muted">Đang tải giá trong nước…</p></div>
      </div>
    </section>
    <section class="blk">
      <p class="label">Chart</p>
      <h2 class="section">PAXG/USD, khung ngày</h2>
      <p class="section-sub">Vàng token hóa bám vàng thế giới, chỉ để tham khảo hình chart. Đúng một bộ chỉ báo: MA 20/50/65/200, EMA 21/34/89/200, Bollinger (21, 2), RSI 14.</p>
      <div class="chart-box">
        <div class="legend">
          <span style="--c:#211d19">PAXG/USD</span>
          <span style="--c:#2e86de">MA 20</span>
          <span style="--c:#8e44ad">MA 50</span>
          <span style="--c:#a2543f">MA 200</span>
          <span style="--c:#cbb26a">Bollinger (21, 2)</span>
        </div>
        <div id="gchart-area"><p class="muted">Đang tải nến ngày và tính chỉ báo…</p></div>
        <canvas id="gchart"></canvas>
        <canvas id="grsi"></canvas>
        <p class="table-note">Nguồn: giá PAXG/USD theo ngày từ dữ liệu công khai. PAXG là token bám giá vàng thế giới, chỉ tham khảo, không thay giá SJC.</p>
      </div>
      <div class="facts" id="gfacts"></div>
      <div class="note">Đọc theo đúng bộ cố định: giá đang ở đâu so với từng đường MA và EMA, RSI ở vùng nào, giá nằm trên hay dưới đường giữa Bollinger. Trang chỉ mô tả trạng thái, không kết luận thay người xem.</div>
    </section>
    <section class="blk">
      <p class="label">Thị trường</p>
      <h2 class="section">Cặp FX nổi bật</h2>
      <p class="section-sub">Tỷ giá tham chiếu miễn phí từ ECB, cập nhật mỗi ngày làm việc.</p>
      <div id="fx-table"><p class="muted">Đang tải tỷ giá…</p></div>
    </section>
    ${promoBandHTML()}`,
  "vang": () => `
    <section class="blk" style="margin-top:40px">
      <p class="label">Giá vàng</p>
      <h2 class="section">Theo dõi giá vàng</h2>
      <p class="section-sub">Vàng thế giới tự động từ nguồn miễn phí; vàng trong nước không có nguồn API miễn phí tin cậy nên Vova cập nhật tay, ghi rõ giờ.</p>
      <div id="gold-spot"><p class="muted">Đang tải giá vàng thế giới…</p></div>
    </section>
    <section class="blk blk--alt">
      <div class="wrap-inner">
        <p class="label">Trong nước</p>
        <h2 class="section">Vàng SJC và nhẫn trơn</h2>
        <p class="section-sub">SJC, nhẫn trơn 9999, DOJI, Phú Quý — tự động từ nguồn niêm yết công khai, mỗi 30 phút.</p>
        <div id="gold-vn"><p class="muted">Đang tải giá trong nước…</p></div>
      </div>
    </section>
    <section class="blk">
      <p class="label">Chart</p>
      <h2 class="section">PAXG/USD, khung ngày</h2>
      <p class="section-sub">Vàng token hóa bám vàng thế giới, chỉ để tham khảo hình chart. Đúng một bộ chỉ báo: MA 20/50/65/200, EMA 21/34/89/200, Bollinger (21, 2), RSI 14.</p>
      <div class="chart-box">
        <div class="legend">
          <span style="--c:#211d19">PAXG/USD</span>
          <span style="--c:#2e86de">MA 20</span>
          <span style="--c:#8e44ad">MA 50</span>
          <span style="--c:#a2543f">MA 200</span>
          <span style="--c:#cbb26a">Bollinger (21, 2)</span>
        </div>
        <div id="gchart-area"><p class="muted">Đang tải nến ngày và tính chỉ báo…</p></div>
        <canvas id="gchart"></canvas>
        <canvas id="grsi"></canvas>
        <p class="table-note">Nguồn: giá PAXG/USD theo ngày từ dữ liệu công khai. PAXG là token bám giá vàng thế giới, chỉ tham khảo, không thay giá SJC.</p>
      </div>
      <div class="facts" id="gfacts"></div>
      <div class="note">Đọc theo đúng bộ cố định: giá đang ở đâu so với từng đường MA và EMA, RSI ở vùng nào, giá nằm trên hay dưới đường giữa Bollinger. Trang chỉ mô tả trạng thái, không kết luận thay người xem.</div>
    </section>
    ${promoBandHTML()}`,
  "fx": () => `
    <section class="blk" style="margin-top:40px">
      <p class="label">Thị trường</p>
      <h2 class="section">Cặp FX nổi bật</h2>
      <p class="section-sub">Tỷ giá tham chiếu miễn phí từ ECB, cập nhật mỗi ngày làm việc.</p>
      <div id="fx-table"><p class="muted">Đang tải tỷ giá…</p></div>
    </section>
    ${promoBandHTML()}`,
};

function themeColor(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "#888"; }

const themeToggle = document.getElementById("theme-toggle");
function syncThemeIcon() {
  if (!themeToggle) return;
  const cur = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
  themeToggle.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b.dataset.setTheme === cur));
}
if (themeToggle) {
  syncThemeIcon();
  themeToggle.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
    const next = b.dataset.setTheme;
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("wlv-theme", next); } catch (e) {}
    syncThemeIcon();
    if (klineData || klineError) renderChart();
    if (goldKline || goldKlineError) renderGoldChart();
  }));
}

/* ---------- Giao dịch demo v2: dashboard luyện tập (logic ở demo.js) ---------- */
function demoPageHTML() {
  return `<section class="hero blk" style="padding-bottom:0">
  <div>
    <p class="label">Công cụ luyện tập</p>
    <h2 class="section">Giao dịch demo When Lambo</h2>
    <p class="section-sub">Giao dịch mô phỏng với tiền ảo, không gửi lệnh ra sàn. Chart, công cụ vẽ và chỉ báo chạy ngay trên web. Crypto dùng nến Binance hoặc OKX; Forex, kim loại và dầu dùng nến broker tham khảo Biquote. Chứng khoán Việt Nam chưa có nguồn nến được phép hiển thị; cổ phiếu Mỹ chưa nối nguồn CFD. Không phải khuyến nghị đầu tư.</p>
  </div>
</section>
<p class="muted" style="padding:12px 18px;margin:0">Crypto, Forex, kim loại và dầu có chart, trendline, Fibonacci, MA/EMA và chỉ báo chạy ngay trên web. Crypto dùng Binance hoặc OKX; Forex, kim loại và dầu dùng báo giá broker Biquote, không phải giá được sàn cấp phép. Chứng khoán Việt Nam tạm dùng biểu đồ nhúng Đầu Tư Tương Lai / SSI, có chọn VN30 và nhập mã khác, công cụ riêng của nguồn. Cổ phiếu Mỹ chưa nối nguồn CFD. Dữ liệu có thể chậm, xem nguồn và thời gian dưới chart. Tài khoản Long/Short dùng tiền ảo, chưa tính phí, funding hay trượt giá; không gửi lệnh ra sàn.</p>
<div id="dz-shell-root"><p class="muted" style="padding:1rem">Đang tải giao dịch demo…</p></div>`;
}
function demoMount() { if (window.demoDashMount) window.demoDashMount(); }

PAGES.login=()=>'<div id="wlv-login-root"></div>';
function route() {
  if (window.demoDashUnmount) window.demoDashUnmount();
  const hash = location.hash.replace(/^#\/?/, "");
  const app = document.getElementById("app");
  if (hash === "thi-truong" || hash === "vang" || hash === "fx") { location.hash = "#/bang-gia"; return; }
  let page = "home";
  if (hash.startsWith("tin/")) {
    const id = decodeURIComponent(hash.slice(4));
    document.body.dataset.page = "tin-tuc"; currentRoute = "news-article"; setActive("tin-tuc"); window.scrollTo(0, 0);
    const draw = (retried) => {
      const n = (newsItems || []).find((x) => x.id === id);
      if (n) { app.innerHTML = newsArticleHTML(n); return; }
      if (!retried) { app.innerHTML = '<section class="blk" style="margin-top:40px"><p class="muted">Đang tải bài…</p></section>'; loadNews(true).then(() => draw(true)); return; }
      app.innerHTML = '<section class="blk" style="margin-top:40px"><h2 class="section">Không tìm thấy bài này</h2><p class="section-sub">Bài có thể đã được gỡ hoặc chưa được duyệt.</p><a class="back" href="#/tin-tuc">← Quay lại Tin tức</a></section>';
    };
    draw(false);
    return;
  }
  if (hash.startsWith("bai/")) {
    const key = hash.slice(4);
    if (ARTICLES[key]) { app.innerHTML = articleHTML(key); page = hash.startsWith("bai/nhan-dinh") ? "tin-tuc" : (["flash-crash-2020","ftx-2022","btc-2021-05","luna-2022"].includes(key) ? "bai-hoc" : "kien-thuc"); document.body.dataset.page = page; window.scrollTo(0, 0); setActive(page); currentRoute = page; return; }
  }
  if (PAGES[hash]) page = hash;
  document.body.dataset.page = page;
  app.innerHTML = PAGES[page]();
  currentRoute = page;
  setActive(page);
  window.scrollTo(0, 0);
  if (page === "thi-truong") renderChart();
  if (page === "vang") renderGoldChart();
  if (page === "fx") renderFx();
  if (page === "vang") { renderGoldSpot(); renderGoldChart(); }
  if (page === "bang-gia") { renderChart(); renderGoldSpot(); renderGoldChart(); renderFx(); }
  if (page === "tin-tuc") { renderNews(); loadNews(); }
  if (page === "tam-ly") loadSentiment();
  if (page === "demo") { demoMount(); loadGold(); }
}

async function loadSentiment() {
  const box = document.getElementById("sentiment-box");
  if (!box) return;
  try {
    const r = await fetch("data/sentiment.json?cb=" + Date.now(), { cache: "reload" });
    if (!r.ok) return;
    const s = await r.json();
    let h = `<p><strong>${esc(s.date_short)}</strong> Chỉ số đang ở <strong>${esc(String(s.fng_value))} điểm — ${esc(s.fng_label)}</strong> (theo alternative.me).</p>`;
    (s.note || []).forEach((p) => { h += `<p>${esc(p)}</p>`; });
    if ((s.markets || []).length) {
      h += `<h3 style="margin:18px 0 6px">Nhiệt kế các thị trường</h3>`;
      s.markets.forEach((p) => { h += `<p>${esc(p)}</p>`; });
    }
    if ((s.flows || []).length) {
      h += `<h3 style="margin:18px 0 6px">Dòng tiền</h3>`;
      s.flows.forEach((p) => { h += `<p>${esc(p)}</p>`; });
    }
    box.innerHTML = h;
  } catch (e) { /* giữ nội dung tĩnh */ }
}

function setActive(page) {
  document.querySelectorAll("#nav a").forEach((a) => a.classList.toggle("active", a.dataset.route === page));
}

window.addEventListener("hashchange", route);
window.addEventListener("resize", () => { if ((currentRoute === "thi-truong" || currentRoute === "bang-gia")) renderChart(); if ((currentRoute === "vang" || currentRoute === "bang-gia")) renderGoldChart(); });

const dl = document.getElementById("date-line");
if (dl) dl.textContent = new Date().toLocaleDateString("vi-VN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

route();
loadTickers();
loadKlines();
loadGold();
loadVangVN();
loadGoldKlines();
loadFx();
setInterval(loadTickers, 90000);
setInterval(loadKlines, 60 * 60 * 1000);

function wlvEmbedChart(areaId,symbol,label){const box=document.getElementById(areaId);if(!box)return;const theme=document.documentElement.dataset.theme==='light'?'light':'dark';if(box.dataset.widget===symbol+theme)return;box.dataset.widget=symbol+theme;const panel=box.closest('.chart-box');if(panel){panel.querySelectorAll('canvas,.legend,.table-note').forEach(e=>{e.hidden=true;e.style.display='none';});const section=panel.closest('section');if(section){const sub=section.querySelector('.section-sub');if(sub)sub.textContent='Chart nến TradingView. Chọn khung thời gian và chỉ báo ngay trong chart.';const facts=section.querySelector('.facts');if(facts){facts.hidden=true;facts.style.display='none';}const heading=section.querySelector('h2');if(heading&&areaId==='chart-area')heading.textContent='BTC/USDT, chart TradingView';if(heading&&areaId==='gchart-area')heading.textContent='XAU/USD, chart TradingView';const note=section.querySelector('.note');if(note)note.textContent='Widget độc lập, dữ liệu của nhà cung cấp có thể chậm và không dùng để khớp lệnh demo. Quản trị vốn là chén thánh duy nhất.';}}box.innerHTML='<p>'+label+'</p><div class="tradingview-widget-container" style="height:600px;width:100%;min-width:0"><div class="tradingview-widget-container__widget" style="height:100%;width:100%"></div></div><p><a href="https://www.tradingview.com/" target="_blank" rel="noopener nofollow">Charts by TradingView</a></p>';const s=document.createElement('script');s.src='https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';s.async=true;s.textContent=JSON.stringify({width:'100%',height:600,autosize:false,symbol,interval:'D',timezone:'Asia/Bangkok',theme,style:'1',locale:'vi_VN',allow_symbol_change:true,support_host:'https://www.tradingview.com'});box.querySelector('.tradingview-widget-container').append(s);}
renderChart=function(){wlvEmbedChart('chart-area','BINANCE:BTCUSDT','BTC/USDT · Binance, không phải BTC/USD tổng hợp.');};
renderGoldChart=function(){wlvEmbedChart('gchart-area','OANDA:XAUUSD','XAU/USD · OANDA, giá quốc tế OTC, không phải vàng vật chất trong nước.');};
const wlvOldRenderFx=renderFx;renderFx=function(){wlvOldRenderFx();const fx=document.getElementById('fx-table');if(fx&&!document.getElementById('wlv-fx-chart')){const c=document.createElement('div');c.id='wlv-fx-chart';fx.after(c);wlvEmbedChart('wlv-fx-chart','OANDA:EURUSD','EUR/USD · OANDA. Đổi cặp tiền trực tiếp trong chart.');}};
renderChart();renderGoldChart();renderFx();

new MutationObserver(()=>{renderChart();renderGoldChart();const fx=document.getElementById("wlv-fx-chart");if(fx)wlvEmbedChart("wlv-fx-chart","OANDA:EURUSD","EUR/USD · OANDA. Đổi cặp tiền trực tiếp trong chart.");}).observe(document.documentElement,{attributes:true,attributeFilter:["data-theme"]});
