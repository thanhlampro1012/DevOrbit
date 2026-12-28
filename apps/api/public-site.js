// DevOrbit · apps/api · render trang công khai (M4.2, M5.1 một phần)
// Đầu vào CHỈ là nội dung đã qua projectPublic (đã duyệt, đã lọc trường) + bản tải đã kiểm link.
// HTML đọc được khi tắt JavaScript; /public.js chỉ tăng cường (video bấm mới tải, lightbox phím/vuốt).
import { esc as h, primaryCta, compareVersion, normalize as defaultNormalize } from '../../packages/domain/rules.js';
import { resume } from './portfolio.js';
import { demos, withClip, releases, latestLink, library, scene, homeLinks, homeTrial, playground, journal, plans } from './discovery.js';
import { guide, downloadLabel, displayCopy, sample, sampleLabel } from './project-guides.js';
import { qrSvg } from '../../packages/domain/qr.js';

// Giữ bản CV ở dạng nháp cho tới khi tác giả duyệt.
export const SHOW_CV = false;
export const sharePages = ['home', 'uses', 'changelog', 'labs', 'devlog'];
const shareImage = (base, page) => abs(base, '/assets/share/' + page + '.jpg');
const githubIssueUrl = (source, slug) => {
  const m = /^https:\/\/github\.com\/([A-Za-z0-9-]+)\/([A-Za-z0-9._-]+?)(?:\.git)?\/?$/.exec(String(source || ''));
  return m ? `https://github.com/${m[1]}/${m[2]}/issues/new?title=${encodeURIComponent(`[${slug}] `)}` : '';
};
const inferOgSize = (image, explicit) => {
  if (Array.isArray(explicit) && explicit[0] > 0 && explicit[1] > 0) return explicit;
  if (!image) return null;
  if (/\/assets\/share\/[^/?#]+\.jpg(?:[?#]|$)/i.test(image)) return [1200, 630];
  if (/\/covers\/[^/?#]+\.(?:jpg|jpeg|webp)(?:[?#]|$)/i.test(image)) return [1600, 900];
  return null;
};

export const PLATFORM_LABEL = { web: 'Web', windows: 'Windows', game: 'Game', other: 'Khác' };
export const STATUS_LABEL = { released: 'Đã phát hành', beta: 'Thử nghiệm', 'in-development': 'Đang phát triển' };
// Loại sự kiện đo lường gắn với CTA chính (nút "Xem video" chỉ cuộn tới khối video, video_start tính khi bấm phát).
const CTA_EVENT = { demo: 'demo_click', download: 'download_click' };
const OS_LABEL = { windows: 'Windows', macos: 'macOS', linux: 'Linux', android: 'Android', ios: 'iOS' };

// ---------- Hai ngôn ngữ ----------
// Tiếng Việt ở gốc site, tiếng Anh dưới /en/. Cùng một bản đã duyệt: chữ sản phẩm lấy từ p.en (đi cùng lần duyệt),
// thiếu bản dịch thì giữ chữ gốc. Hàm render nhận lang ('vi' mặc định) => mọi test/đường dẫn cũ giữ nguyên.
export const LANGS = ['vi', 'en'];
const PLATFORM_EN = { web: 'Web', windows: 'Windows', game: 'Game', other: 'Other' };
const STATUS_EN = { released: 'Released', beta: 'Beta', 'in-development': 'In development' };
const T = {
  vi: {
    skip: 'Bỏ qua tới nội dung', brandSub: ' — nơi trưng bày sản phẩm mình tự làm', mainNav: 'Điều hướng chính', products: 'Sản phẩm',
    switchTo: 'en', switchShort: 'EN', switchLabel: 'Read in English', toLight: 'Chuyển sang giao diện sáng', toDark: 'Chuyển sang giao diện tối', orbitCap: 'Mỗi chấm là một sản phẩm ·', specs: 'Thông số',
    devLog: 'Nhật ký phát triển', desktop: 'Ứng dụng máy tính', projects: n => `${n} dự án`, aboutMe: 'Về mình', techUsed: 'Công nghệ đã dùng',
    contact: 'Liên hệ', viewDetails: 'Xem chi tiết', all: 'Tất cả', filterBy: 'Lọc theo nền tảng', overview: 'Tổng quan',
    nProducts: 'sản phẩm', nPlatforms: 'nhóm', nReleased: 'đã phát hành', eyebrow: 'Trưng bày sản phẩm mình tự làm',
    defaultRole: 'Các sản phẩm đã phát hành và đang phát triển.', featured: 'Nổi bật', catalog: 'Danh mục', search: 'Tìm sản phẩm', searchBtn: 'Tìm',
    empty: 'Chưa có sản phẩm phù hợp.', desc: (n, a) => `${n} sản phẩm của ${a || 'tác giả'}`, none: 'Chưa có sản phẩm nào được công bố.',
    catTitle: l => 'Sản phẩm ' + l, demoVideo: 'Video demo', videoPreview: n => 'Ảnh xem trước video ' + n, play: '▶ Phát video',
    openVideo: 'Mở video ở nguồn', transcript: 'Nội dung video (thay thế)', image: 'Ảnh', prev: '← Trước', close: 'Đóng (Esc)', next: 'Sau →',
    gallery: 'Ảnh sản phẩm', platform: 'Nền tảng', version: 'Phiên bản', size: 'Dung lượng', date: 'Ngày', dl: 'Tải', beta: 'Thử nghiệm',
    viaGh: 'Dẫn ra GitHub Releases', shaNote: 'Do chủ sở hữu khai báo — đối chiếu sau khi tải', notProvided: 'Chưa có', downloads: 'Bản tải',
    dlNote: 'Chỉ hiển thị liên kết đã kiểm tra. Nhấp tải không đảm bảo cài đặt thành công trên mọi máy.', tech: 'Công nghệ',
    smartScreen: 'Windows có thể hiện cảnh báo SmartScreen. Kiểm tra nguồn phát hành và đối chiếu SHA-256 trước khi mở. Nếu chưa xác minh được tệp, hãy dừng lại.',
    lastUpdate: 'Cập nhật gần nhất', source: 'Mã nguồn', techSpecs: 'Thông số kỹ thuật', pnNext: 'Tiếp theo →', pnPrev: '← Trước',
    tryIt: 'Dùng thử', watch: 'Xem video', otherDl: 'Bản tải khác', otherOs: 'Chọn nền tảng khác', coverOf: n => 'Ảnh bìa ' + n, onPage: 'Mục trong trang',
    tocImages: 'Ảnh', highlights: 'Lợi ích', intro: 'Giới thiệu', start: 'Bắt đầu', faqShort: 'Hỏi đáp', getStarted: 'Cách bắt đầu',
    reqs: 'Yêu cầu máy', limits: 'Giới hạn hiện tại', faq: 'Câu hỏi thường gặp', changelog: 'Thay đổi phiên bản', share: 'Chia sẻ', link: 'Đường dẫn',
    shareBtn: 'Chia sẻ / sao chép', copied: 'Đã sao chép', updated: 'Cập nhật', pnNav: 'Sản phẩm trước và tiếp theo', related: 'Sản phẩm liên quan',
    lost: 'Lạc quỹ đạo', gone: 'Trang không tồn tại hoặc đã bị gỡ.', home: 'Về trang chủ', notFound: 'Không tìm thấy',
    crumb: 'Vị trí trang', crumbHome: 'Trang chủ', clearQ: 'Xóa từ khóa', showAll: 'Xóa bộ lọc · Hiện tất cả', techHint: 'Bấm một công nghệ để lọc danh mục',
    copySha: 'Chép SHA-256', copiedSha: 'Đã chép', selectedSha: 'Đã chọn — nhấn Ctrl+C', selected: 'Đã chọn — nhấn Ctrl+C để chép',
    videoFail: 'Không phát được video ở đây — mở ở nguồn',
    explore: 'Khám phá sản phẩm', searchPh: 'Tìm dự án',
    orbitHint: 'Bấm để đi tới sản phẩm',
    launchLabel: 'Bản phát hành khuyến nghị', verifiedSha: 'Có mã SHA-256 đối chiếu',
    ctaHeading: 'Cùng làm gì đó?', ctaSub: 'Có ý tưởng, góp ý hoặc muốn hợp tác — cứ nhắn cho mình.', backTop: 'Về đầu trang ↑',
    logStage: 'Xem nhanh nhật ký phát triển', logOpen: 'Xem trang sản phẩm →',
    usesNav: 'Về mình', usesDesc: 'Kinh nghiệm, cách mình làm sản phẩm, công cụ đang dùng và những dự án vừa cập nhật.',
    usesNow: 'Đang cập nhật gần đây', usesTools: 'Công cụ & thiết lập', usesMore: 'Tìm hiểu thêm về mình →',
    rssTitle: 'Nhật ký phát triển DevOrbit', rssDesc: 'Cập nhật mới nhất từ các sản phẩm đã phát hành của',
    changelogNav: 'Nhật ký',
    quick: 'Xem nhanh', need: 'Nhu cầu', universe: 'Khám phá vũ trụ', pick: 'Chọn một hành tinh để xem sản phẩm',
    roadmap: 'Lộ trình sản phẩm', timeline: 'Dòng thời gian phát hành', versions: 'Chỉ hiện bản có số phiên bản',
    noStage: 'Chưa có sản phẩm ở giai đoạn này.', nextStage: 'Giai đoạn tiếp theo',
    filterToggle: 'Bộ lọc', filterClearNeed: 'Xóa lọc nhu cầu', filterClearSt: 'Xóa lọc trạng thái',
    pinnedJump: 'Xem mục Nổi bật ↑',
    catalogMoreTpl: 'Xem thêm {n} dự án khác · đang hiện {shown}/{total}', catalogLessTpl: 'Thu gọn về {limit} dự án đầu',
    catDesc: (n, label, a) => `${n} sản phẩm ${label} của ${a || 'tác giả'} — ảnh thật, thông số kỹ thuật và link dùng thử/tải về.`,
    universeLegend: 'Chú giải màu nền tảng', relReasonSame: 'Cùng mục đích & nền tảng', relReasonNeed: 'Cùng mục đích sử dụng', relReasonPf: 'Cùng nền tảng',
    demoLive: 'Dùng thử trực tiếp', signedNote: 'Chưa ký số EV (kiểm SHA-256 trước khi chạy)',
    changelogTitle: 'Nhật ký phát triển', changelogDesc: 'Điểm tin sản phẩm mới cập nhật hôm nay và tuần này cùng toàn bộ lịch sử phát hành.',
    changelogAll: 'Xem toàn bộ nhật ký →', changelogFilter: 'Lọc theo sản phẩm', changelogAllProd: 'Tất cả sản phẩm',
    changelogCount: n => `${n} bản cập nhật`, rssSub: 'Theo dõi RSS',
    newsKickerToday: 'Hôm nay', newsKickerWeek: 'Tuần này', newsKickerRecent: 'Mới cập nhật',
    newsTodayTitle: 'Hôm nay có gì mới?', newsWeekTitle: 'Tuần này có gì mới?', newsRecentTitle: 'Gần đây có gì mới?',
    newsLead: 'Điểm qua các tính năng mới và thay đổi sau chỉnh sửa ở những sản phẩm vừa cập nhật.',
    newsScopeLabel: 'Chọn khung thời gian điểm tin', newsToday: 'Hôm nay', newsWeek: 'Tuần này', newsRecent: 'Gần đây',
    newsFeatures: 'Tính năng & điểm mới', newsAllTimeline: 'Xem toàn bộ dòng thời gian ↓',
    newsEmptyToday: 'Hôm nay chưa có bản cập nhật mới.', newsEmptyWeek: 'Tuần này chưa có bản cập nhật mới.',
    newsSwitchWeek: 'Xem cập nhật tuần này', newsSwitchRecent: 'Xem cập nhật gần đây',
    quickSearch: 'Tìm nhanh sản phẩm', quickSearchPh: 'Gõ tên, mô tả hoặc công nghệ…', quickSearchEmpty: 'Không tìm thấy sản phẩm phù hợp.', quickSearchHint: '↑↓ chọn · Enter mở · Esc đóng',
    statusFilter: 'Lọc theo trạng thái', sortLabel: 'Sắp xếp', sortFeatured: 'Nổi bật', sortUpdated: 'Mới cập nhật', sortName: 'Tên A–Z',
    caseStudyTitle: 'Bài toán & Giải pháp', caseStudyToc: 'Giải pháp', csProblem: 'Thách thức', csSolution: 'Giải pháp', csResult: 'Kết quả',
    qrSummary: 'Hiện mã QR mở trên điện thoại', qrCaption: 'Quét bằng camera điện thoại để mở nhanh trang này.', qrTitle: n => 'Mã QR tới ' + n,
    osDetected: os => `Khuyến nghị cho ${os}`, lbZoom: 'Bấm vào ảnh để phóng to 1:1', lbStrip: 'Chọn ảnh nhanh',
    winCmpTitle: 'So sánh nhanh ứng dụng Windows', winCmpLead: 'Tất cả dữ liệu dưới đây đọc trực tiếp từ bản phát hành đã duyệt — không có số đo ước đoán.',
    winCmpApp: 'Ứng dụng', winCmpTech: 'Công nghệ', winCmpTry: 'Dùng thử trước', winCmpDl: 'Bản tải hiện có', winCmpSign: 'Ký số',
    winCmpYesTry: 'TRYME giả lập', winCmpPageSample: 'Ví dụ trên trang', winCmpSourceOnly: 'Mã nguồn (chưa đóng gói)', winCmpUnsigned: 'Chưa ký EV (có SHA-256)', winCmpUnsignedNoSha: 'Chưa ký EV (chưa kèm SHA-256)',
    verifyGuideSum: 'Hướng dẫn 2 bước: xác minh nguồn phát hành & mã SHA-256',
    verifyStep1: 'Kiểm tra đường dẫn tải đúng từ trang GitHub Releases chính chủ và đối chiếu đúng phiên bản, dung lượng trước khi mở tệp.',
    verifyStep2: 'Mở PowerShell tại thư mục chứa tệp vừa tải và chạy lệnh kiểm mã băm bên dưới để so khớp 100% chuỗi SHA-256 ở bảng trên. Nếu sai lệch hoặc chưa xác minh được tệp, hãy dừng lại.',
    verifyStep2NoSha: 'Bản tải này chưa đính kèm mã SHA-256 trên bảng; chỉ mở khi đã tự xác minh đúng nguồn phát hành chính chủ, nếu không hãy dừng lại.',
    verifyCmdLabel: 'Lệnh PowerShell kiểm SHA-256', copyPsSha: 'Chép lệnh PowerShell', copiedPsSha: 'Đã chép lệnh'
  },
  en: {
    skip: 'Skip to content', brandSub: ' — a showcase of things I build', mainNav: 'Main navigation', products: 'Products',
    switchTo: 'vi', switchShort: 'VI', switchLabel: 'Đọc bằng tiếng Việt', toLight: 'Switch to light theme', toDark: 'Switch to dark theme', orbitCap: 'Each dot is one product ·', specs: 'Specs',
    devLog: 'Development log', desktop: 'Desktop apps', projects: n => `${n} project${n === 1 ? '' : 's'}`, aboutMe: 'About me', techUsed: 'Tech I use',
    contact: 'Contact', viewDetails: 'View details', all: 'All', filterBy: 'Filter by platform', overview: 'Overview',
    nProducts: 'products', nPlatforms: 'groups', nReleased: 'released', eyebrow: 'Things I design and build',
    defaultRole: 'Released and in-progress products.', featured: 'Featured', catalog: 'Catalog', search: 'Search products', searchBtn: 'Search',
    empty: 'No matching products.', desc: (n, a) => `${n} products by ${a || 'the author'}`, none: 'No products published yet.',
    catTitle: l => l + ' products', demoVideo: 'Demo video', videoPreview: n => 'Video preview of ' + n, play: '▶ Play video',
    openVideo: 'Open video at source', transcript: 'Video transcript', image: 'Image', prev: '← Previous', close: 'Close (Esc)', next: 'Next →',
    gallery: 'Screenshots', platform: 'Platform', version: 'Version', size: 'Size', date: 'Date', dl: 'Download', beta: 'Beta',
    viaGh: 'Hosted on GitHub Releases', shaNote: 'Declared by the owner — verify after downloading', notProvided: 'Not provided', downloads: 'Downloads',
    dlNote: 'Only checked links are shown. A download does not guarantee it installs on every machine.', tech: 'Tech stack',
    smartScreen: 'Windows SmartScreen may show a warning. Check the publisher and compare the SHA-256 before opening the file. Stop if you cannot verify the download.',
    lastUpdate: 'Last update', source: 'Source code', techSpecs: 'Technical specs', pnNext: 'Next →', pnPrev: '← Previous',
    tryIt: 'Try it', watch: 'Watch video', otherDl: 'Other downloads', otherOs: 'Other platforms', coverOf: n => 'Cover of ' + n, onPage: 'On this page',
    tocImages: 'Screenshots', highlights: 'Highlights', intro: 'Overview', start: 'Get started', faqShort: 'FAQ', getStarted: 'Getting started',
    reqs: 'System requirements', limits: 'Current limitations', faq: 'Frequently asked questions', changelog: 'Changelog', share: 'Share', link: 'Link',
    shareBtn: 'Share / copy', copied: 'Copied', updated: 'Updated', pnNav: 'Previous and next product', related: 'Related products',
    lost: 'Lost in orbit', gone: 'This page does not exist or has been removed.', home: 'Back to home', notFound: 'Not found',
    crumb: 'Breadcrumb', crumbHome: 'Home', clearQ: 'Clear search', showAll: 'Clear filters · Show all', techHint: 'Pick a technology to filter the catalog',
    copySha: 'Copy SHA-256', copiedSha: 'Copied', selectedSha: 'Selected — press Ctrl+C', selected: 'Selected — press Ctrl+C to copy',
    videoFail: 'The video cannot play here — open it at the source',
    explore: 'Explore products', searchPh: 'Find a project',
    orbitHint: 'Click to jump to product',
    launchLabel: 'Recommended release', verifiedSha: 'SHA-256 checksum included',
    ctaHeading: 'Want to build something together?', ctaSub: 'Have an idea, feedback, or want to collaborate — feel free to reach out.', backTop: 'Back to top ↑',
    logStage: 'Development log preview', logOpen: 'Open product page →',
    usesNav: 'About', usesDesc: 'My background, how I build products, the tools I use and what I’ve been working on.',
    usesNow: 'Recent updates', usesTools: 'Tools & setup', usesMore: 'More about me →',
    rssTitle: 'DevOrbit Development Log', rssDesc: 'Latest updates from published products by',
    changelogNav: 'Changelog',
    quick: 'Quick view', need: 'Goal', universe: 'Explore the universe', pick: 'Select a planet to preview a product',
    roadmap: 'Product roadmap', timeline: 'Release timeline', versions: 'Only show versioned releases',
    noStage: 'No products at this stage yet.', nextStage: 'Next stage',
    filterToggle: 'Filters', filterClearNeed: 'Clear goal filter', filterClearSt: 'Clear status filter',
    pinnedJump: 'Jump to Featured ↑',
    catalogMoreTpl: 'Show {n} more projects · showing {shown}/{total}', catalogLessTpl: 'Show fewer (first {limit} projects)',
    catDesc: (n, label, a) => `${n} ${label} products by ${a || 'the author'} — real screenshots, specs, and verified demo/download links.`,
    universeLegend: 'Platform color legend', relReasonSame: 'Same goal & platform', relReasonNeed: 'Same use case', relReasonPf: 'Same platform',
    demoLive: 'Try live demo', signedNote: 'Unsigned indie build (verify SHA-256 before running)',
    changelogTitle: 'Changelog', changelogDesc: 'What’s new today and this week across recently updated products, plus the full release timeline.',
    changelogAll: 'View full changelog →', changelogFilter: 'Filter by product', changelogAllProd: 'All products',
    changelogCount: n => `${n} update${n === 1 ? '' : 's'}`, rssSub: 'Subscribe RSS',
    newsKickerToday: 'Today', newsKickerWeek: 'This week', newsKickerRecent: 'Recently updated',
    newsTodayTitle: 'What’s new today?', newsWeekTitle: 'What’s new this week?', newsRecentTitle: 'What’s new recently?',
    newsLead: 'Highlights of new features and post-fix improvements from recently updated products.',
    newsScopeLabel: 'Filter newsfeed by timeframe', newsToday: 'Today', newsWeek: 'This week', newsRecent: 'Recent',
    newsFeatures: 'New & notable features', newsAllTimeline: 'Browse full timeline ↓',
    newsEmptyToday: 'No new updates released today yet.', newsEmptyWeek: 'No updates released this week yet.',
    newsSwitchWeek: 'View this week’s updates', newsSwitchRecent: 'View recent updates',
    quickSearch: 'Quick search products', quickSearchPh: 'Type name, summary, or tech…', quickSearchEmpty: 'No matching products found.', quickSearchHint: '↑↓ navigate · Enter open · Esc close',
    statusFilter: 'Filter by status', sortLabel: 'Sort by', sortFeatured: 'Featured', sortUpdated: 'Recently updated', sortName: 'Name A–Z',
    caseStudyTitle: 'Technical Case Study', caseStudyToc: 'Case study', csProblem: 'Challenge', csSolution: 'Solution', csResult: 'Outcome',
    qrSummary: 'Show QR code for mobile', qrCaption: 'Scan with your phone camera to open this page.', qrTitle: n => 'QR code for ' + n,
    osDetected: os => `Recommended for ${os}`, lbZoom: 'Click image to toggle 1:1 zoom', lbStrip: 'Quick image strip',
    winCmpTitle: 'Quick Windows app comparison', winCmpLead: 'Every cell below is rendered directly from approved release records — no estimated benchmarks.',
    winCmpApp: 'App', winCmpTech: 'Tech stack', winCmpTry: 'Try first', winCmpDl: 'Available build', winCmpSign: 'Code signing',
    winCmpYesTry: 'TRYME sandbox', winCmpPageSample: 'On-page preview', winCmpSourceOnly: 'Source only (no installer)', winCmpUnsigned: 'Unsigned indie (SHA-256)', winCmpUnsignedNoSha: 'Unsigned indie (no SHA-256)',
    verifyGuideSum: '2-step guide: verify release publisher & SHA-256 checksum',
    verifyStep1: 'Confirm the download comes from the official GitHub Releases page and matches the listed version and file size before opening it.',
    verifyStep2: 'Open PowerShell in the download folder and run the command below to match the SHA-256 hash in the table above character-for-character. Stop if you cannot verify the file.',
    verifyStep2NoSha: 'This build does not list a SHA-256 checksum yet; verify the official release publisher carefully and stop if you cannot verify the file.',
    verifyCmdLabel: 'PowerShell SHA-256 check command', copyPsSha: 'Copy PowerShell command', copiedPsSha: 'Command copied'
  }
};
const TRYME_PRESET = { piewheel: 'piewheel', 'desktop-pet': 'desktop-pet', 'dynamic-island-windows': 'dynamic-island' };
const L = lang => (lang === 'en' ? 'en' : 'vi');
const platformLabel = (k, lang) => (L(lang) === 'en' ? PLATFORM_EN : PLATFORM_LABEL)[k];
const statusLabel = (k, lang) => (L(lang) === 'en' ? STATUS_EN : STATUS_LABEL)[k];
// Đường dẫn theo ngôn ngữ: '/p/x' => '/en/p/x' cho tiếng Anh.
export const langPath = (lang, path) => (L(lang) === 'en' ? '/en' : '') + path;
// Pha 3: đường dẫn chuẩn của trang sản phẩm có dấu / cuối (/p/<slug>/) — GitHub Pages phục vụ thư mục p/<slug>/index.html,
// thiếu / thì Pages trả 301. Sitemap, canonical, hreflang, og:url, link chia sẻ và mọi link nội bộ đều dùng dạng này.
export const pPath = slug => '/p/' + slug + '/';
// Cache-busting: ?v=<8 ký tự đầu SHA-256 nội dung> cho public.css / public.js / theme.js (máy chủ và bản tĩnh đặt cùng giá trị).
let ASSET_V = {};
export function setAssetVersions(map) { ASSET_V = map && typeof map === 'object' ? { ...map } : {}; }
const assetUrl = (base, file) => abs(base, '/' + file) + (ASSET_V[file] ? '?v=' + ASSET_V[file] : '');
const link = (base, lang, path) => abs(base, langPath(lang, path));
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function fmtDate(d, lang) {
  if (L(lang) === 'vi') return vnDate(d);
  const [y, m, day] = d.split('-');
  return `${MONTHS[Number(m) - 1]} ${Number(day)}, ${y}`;
}
// Chữ sản phẩm theo ngôn ngữ: chồng bản dịch (đã duyệt) lên bản gốc; ảnh/mục thay đổi khớp theo thứ tự.
export function localize(p, lang) {
  if (L(lang) !== 'en') return displayCopy(p, lang);
  const t = p?.en || {};
  const out = { ...p };
  for (const k of ['name', 'category', 'summary', 'body', 'videoCaption', 'features', 'gettingStarted', 'requirements', 'limits', 'faq', 'stack']) if (t[k] != null) out[k] = t[k];
  // Tránh trộn ghi chú lệch phiên bản tiếng Việt vào đầu câu tiếng Anh khi thiếu en.previewNote.
  out.previewNote = t.previewNote != null ? t.previewNote : '';
  if (t.caseStudy) out.caseStudy = { ...(p.caseStudy || {}), ...t.caseStudy };
  if (t.media) out.media = p.media.map((m, i) => ({ ...m, description: t.media[i] || m.description }));
  if (t.changelog) out.changelog = p.changelog.map((c, i) => ({ ...c, notes: t.changelog[i] || c.notes }));
  return displayCopy(out, lang);
}
const CTA_EN = { 'Dùng thử': 'Try it', 'Tải cho Windows': 'Download for Windows', 'Tải xuống': 'Download', 'Xem video': 'Watch video' };
const ctaText = (cta, lang) => (L(lang) === 'en' ? CTA_EN[cta.label] || cta.label : cta.label);

// URL tuyệt đối, giữ đường dẫn con (vd. https://x.github.io/DevOrbit/).
export function abs(base, path = '/') {
  const b = String(base || '').replace(/\/+$/, '');
  return b + (path.startsWith('/') ? path : '/' + path);
}

// CSP cho trang public: ảnh/video chỉ từ host được duyệt; iframe chỉ youtube-nocookie (sau khi khách bấm).
// speculation: chỉ khi trang có luật tải trước (site HTTPS) — Safari chưa biết từ khóa này và báo lỗi console.
// Đếm lượt xem ẩn danh qua GoatCounter (mã site trong site-profile.json): public.js tải một ảnh 1×1 từ <mã>.goatcounter.com/count,
// không cookie, không script ngoài => CSP chỉ cần thêm host đó vào img-src. Trống => không đếm, trang không có data-gc.
let COUNTER = '';
export function setSiteCounter(code) { COUNTER = code ? `https://${code}.goatcounter.com` : ''; }
export function publicCsp(mediaHosts = [], connectOrigins = [], { speculation = false } = {}) {
  const hs = mediaHosts.map(x => 'https://' + x).join(' ');
  return ["default-src 'none'", `script-src 'self'${speculation ? " 'inline-speculation-rules'" : ''}`, "style-src 'self'", `img-src 'self' data:${hs ? ' ' + hs : ''}${COUNTER ? ' ' + COUNTER : ''}`,
    `media-src 'self'${hs ? ' ' + hs : ''}`, 'frame-src https://www.youtube-nocookie.com', "form-action 'self'",
    "base-uri 'none'", "object-src 'none'", "frame-ancestors 'none'",
    ...(connectOrigins.length ? ['connect-src ' + connectOrigins.join(' ')] : [])].join('; ');
}

// Tải trước trang đích khi khách sắp bấm (rê chuột / chạm) để chuyển trang không phải chờ mạng.
// Chỉ link nội bộ dưới base, không mở tab mới; chỉ tải HTML (prefetch), không chạy JS trang đích.
// Chỉ khi site chạy HTTPS (Safari từ chối prefetch trên http và báo lỗi console).
export const usesPrefetch = base => /^https:\/\//i.test(String(base || ''));
function prefetchRules(base) {
  if (!usesPrefetch(base)) return '';
  const rules = { prefetch: [{ where: { and: [{ href_matches: abs(base, '/') + '*' }, { selector_matches: 'a[href]:not([target]):not([download])' }] }, eagerness: 'moderate' }] };
  return `<script type="speculationrules">${JSON.stringify(rules).replace(/</g, '\\u003c')}</script>`;
}

// Logo trang trí (aria-hidden): lõi gradient + vệ tinh quay trên quỹ đạo nghiêng.
const LOGO = '<svg class="logo" viewBox="0 0 32 32" aria-hidden="true" focusable="false"><defs><linearGradient id="og" x1="0" y1="0" x2="1" y2="1">'
  + '<stop offset="0" stop-color="#8fbcf9"/><stop offset="1" stop-color="#986ee2"/></linearGradient></defs>'
  + '<g transform="rotate(-25 16 16)"><ellipse class="ring" cx="16" cy="16" rx="14" ry="6"/></g><circle class="core" cx="16" cy="16" r="6"/>'
  + '<g transform="rotate(-25 16 16)"><g class="orbit"><circle class="moon" cx="30" cy="16" r="2.2"/></g></g></svg>';
const ORBITS = '<div class="orbits" aria-hidden="true"><span></span><span></span><span></span><b class="planet"></b></div>';
// Trang chủ: 3 quỹ đạo = 3 nhóm nền tảng (ngoài Web, giữa Windows, trong Game; "Khác" đi cùng Web), mỗi chấm là một sản phẩm đã duyệt.
// Thêm sản phẩm chỉ thêm chấm trên vòng sẵn có; mỗi vòng hiện tối đa RING_MAX chấm (thứ tự trang chủ), chú thích ghi đủ số lượng.
// Vị trí chấm theo class a0..a23 (bước 15°) vì CSP không cho style inline. Cả khối là trang trí (aria-hidden, tabindex=-1):
// danh sách sản phẩm đầy đủ, dùng được bằng bàn phím/trình đọc màn hình nằm ở lưới bên dưới.
const RINGS = [['web', 'other'], ['windows'], ['game']];
const RING_MAX = 8;
export function orbitRings(items) {
  const sorted = catalogOrder(items);
  return RINGS.map(kinds => sorted.filter(p => kinds.includes(p.platform)));
}
function productOrbits(items, base, lang = 'vi') {
  const rings = orbitRings(items);
  const spans = rings.map((list, r) => {
    const shown = list.slice(0, RING_MAX);
    return `<span class="r${r}${shown.length ? ' on' : ''}">${shown.map((p, i) => `<i class="arm a${(Math.round(i * 24 / shown.length) + r * 5) % 24}"><a class="sat pf-${h(p.platform)}" href="${h(link(base, lang, pPath(p.slug)))}" tabindex="-1" data-slug="${h(p.slug)}"><b>${h(p.name)}</b></a></i>`).join('')}</span>`;
  }).join('');
  const label = r => RINGS[r].filter(k => rings[r].some(p => p.platform === k)).map(k => platformLabel(k, lang)).join(' · ');
  const key = rings.map((list, r) => list.length ? `<li class="pf-${RINGS[r][0]}">${h(label(r))} <b>${list.length}</b></li>` : '').join('');
  return `<div class="orbits live" aria-hidden="true" data-script="${h(assetUrl(base, 'orbit.js'))}" data-style="${h(assetUrl(base, 'orbit.css'))}">${spans}<b class="planet"></b><ul class="orbit-key"><li class="cap">${T[L(lang)].orbitCap}</li>${key}</ul></div>`;
}
// Favicon nhúng (data: — CSP img-src cho phép), không thêm tệp/không request /favicon.ico 404.
const FAVICON = `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'>`
  + `<defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='%238fbcf9'/><stop offset='1' stop-color='%23986ee2'/></linearGradient></defs>`
  + `<ellipse cx='16' cy='16' rx='14.5' ry='5.5' fill='none' stroke='%238fbcf9' stroke-width='2.2' transform='rotate(-25 16 16)'/>`
  + `<circle cx='16' cy='16' r='8.5' fill='url(%23g)'/></svg>">`;

// Trang đặt trên <user>.github.io => hồ sơ GitHub của chính chủ (suy từ địa chỉ thật, không cấu hình thêm). Nơi khác: không có link.
function ghProfile(base) {
  const m = /^https:\/\/([a-z0-9-]+)\.github\.io(\/|$)/i.exec(String(base || ''));
  return m ? 'https://github.com/' + m[1] : '';
}
// path: đường dẫn trang không kèm tiền tố ngôn ngữ => canonical, hreflang và nút đổi ngôn ngữ (alt=false: trang không có bản kia).
// Nút sáng/tối: hidden khi tắt JS (không thành nút vô tác dụng); public.js bật và gắn nhãn theo giao diện hiện tại.
// Hai biểu tượng SVG, CSS chỉ hiện một: đang tối => mặt trời (bấm để sáng), đang sáng => mặt trăng.
// Biểu tượng điều khiển: SVG nét đồng nhất (stroke 2, đầu tròn), không emoji.
const ICON_X = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const ICON_COPY = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="8.5" y="8.5" width="11" height="11" rx="2.2"/><path d="M15.5 8.5V6.7a2.2 2.2 0 0 0-2.2-2.2H6.7a2.2 2.2 0 0 0-2.2 2.2v6.6a2.2 2.2 0 0 0 2.2 2.2h1.8"/></svg>';
const ICON_SEARCH = '<svg class="q-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>';
const ICON_DL = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 4v11M7.5 11.5L12 16l4.5-4.5M5 19.5h14"/></svg>';
const ICON_SHIELD = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z"/><path d="M9.5 12.2l1.8 1.8 3.4-3.8"/></svg>';
const THEME_BTN = (t) => `<button class="theme" type="button" hidden aria-label="${t.toLight}" data-light="${t.toLight}" data-dark="${t.toDark}">`
  + '<svg class="sun" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg>'
  + '<svg class="moon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20 14.6A8.3 8.3 0 0 1 9.4 4a8.3 8.3 0 1 0 10.6 10.6z"/></svg></button>';
function horizonCta(profile, gh, author, t) {
  const cs = profile?.contacts || [];
  const primary = cs.find(c => c.url.startsWith('mailto:')) || cs[0] || (gh ? { label: 'GitHub', url: gh } : null);
  const secondary = cs.find(c => c !== primary && /github/i.test(c.label)) || (primary && !/github/i.test(primary.label) && gh ? { label: 'GitHub', url: gh } : null);
  return `<section class="horizon-cta" aria-labelledby="ket-trang"><div class="horizon-arc" aria-hidden="true"></div><div class="horizon-in"><p class="eyebrow">${h(author || 'DevOrbit')}</p><h2 id="ket-trang">${t.ctaHeading}</h2><p class="horizon-sub">${t.ctaSub}</p><div class="horizon-actions">${primary ? `<a class="btn primary" href="${h(primary.url)}"${primary.url.startsWith('mailto:') ? '' : ' rel="noopener noreferrer me"'}>${h(primary.label)}</a>` : ''}${secondary ? `<a class="btn ghost" href="${h(secondary.url)}" rel="noopener noreferrer me">${h(secondary.label)}</a>` : ''}<a class="btn ghost to-top" href="#top">${t.backTop}</a></div></div></section>`;
}
const SEARCH_BTN = (t) => `<button class="site-search-btn" type="button" hidden aria-label="${h(t.quickSearch)}" title="${h(t.quickSearch)} (Ctrl+K)" data-ph="${h(t.quickSearchPh)}" data-empty="${h(t.quickSearchEmpty)}" data-hint="${h(t.quickSearchHint)}" data-close="${h(t.close)}">${ICON_SEARCH}</button>`;
function searchKey(p, normalize) {
  const game = p.platform === 'game' && /roblox/i.test([p.category, p.summary, ...(p.stack || [])].join(' '));
  // Cho phép ghép từ trong tên, từ khóa và công nghệ. Phần mô tả sau dấu phân cách chỉ khớp theo cụm.
  // Chỉ khử trùng nguyên cụm trong danh sách terms để không cắt đứt cụm nhiều từ như "du lich".
  const terms = [...new Set([p.name, guide(p.slug).aliases, game && 'tro choi roblox game roblox',
    platformLabel(p.platform, 'vi'), p.category, ...(p.stack || []), ...techNames(p)].filter(Boolean).map(x => normalize(x).trim()).filter(Boolean))];
  return normalize(terms.join(' ') + ' ; ' + (p.summary || '')).replace(/\s+/g, ' ').trim();
}

function searchEmbed(items, base, lang, path) {
  if (!items?.length) return '';
  const data = catalogOrder(items.map(p => localize(p, lang))).map(p => ({
    n: p.name, u: link(base, lang, pPath(p.slug)), pf: platformLabel(p.platform, lang),
    id: p.slug, ...(p.cover ? { thumb: previewCover(p.cover, VARIANTS?.get(p.cover)?.[0]) } : {}), updates: releases(p).map(c => [c.key, c.label]),
    st: statusLabel(p.status, lang), t: p.tone || 'blue',
    // Trang nền tảng chỉ có thẻ của một nhóm. Tận dụng chỉ mục tìm nhanh để đếm cả các nhóm còn lại.
    ...(path.startsWith('/c/') ? { platform: p.platform, status: p.status, need: needOf(p) } : {}),
    ...(path === '/' ? {} : { s: clip(p.summary, 90), k: searchKey(p, defaultNormalize) })
  }));
  return `<script type="application/json" id="pub-search">${JSON.stringify(data).replace(/</g, '\\u003c').replace(/>/g, '\\u003e')}</script>`;
}
function shell({ title, desc, path = '/', base, image, imageSize = null, jsonLd, body, robots = 'index,follow', preview = false, analytics = null, tone = '', author = '', lang = 'vi', alt = true, canon = true, profile = null, showCredits = true, searchItems = null, sampleSlug = '' }) {
  const gh = ghProfile(base), t = T[L(lang)], canonical = link(base, lang, path);
  const ogSize = inferOgSize(image, imageSize);
  const activeNav = p => path === p || (p === '/' && path.startsWith('/c/'));
  const sectionCss = activeNav('/devlog/') ? 'stories.css' : path.startsWith('/p/') ? 'product.css' : activeNav('/uses/') ? 'profile.css' :
    activeNav('/changelog/') ? 'updates.css' : activeNav('/') && canon ? 'catalog.css' : '';
  const sampleAssets = sampleSlug
    ? `<link rel="stylesheet" href="${h(assetUrl(base, 'samples.css'))}">` +
      (['voice-studio', 'horizon-somewhere-away'].includes(sampleSlug) ? `<script defer src="${h(assetUrl(base, 'samples.js'))}"></script>` : '')
    : '';
  const pageAssets = activeNav('/labs/')
    ? `<link rel="stylesheet" href="${h(assetUrl(base, 'labs.css'))}"><script defer src="${h(assetUrl(base, 'labs.js'))}"></script>`
    : activeNav('/try/')
      ? `<link rel="stylesheet" href="${h(assetUrl(base, 'tryme.css'))}"><script defer src="${h(assetUrl(base, 'tryme.js'))}"></script>`
      : activeNav('/changelog/') ? `<link id="updates-module" rel="modulepreload" href="${h(assetUrl(base, 'updates.js'))}">`
      : activeNav('/') && canon ? `<link id="catalog-module" rel="modulepreload" href="${h(assetUrl(base, 'catalog.js'))}">` : '';
  const meta = [
    `<title>${h(title)}</title>`,
    `<meta name="description" content="${h(desc)}">`,
    // Trang 404 (canon=false): không canonical, không og:url — chỉ noindex (Pha 3).
    canon ? `<link rel="canonical" href="${h(canonical)}">` : '',
    `<meta name="referrer" content="strict-origin-when-cross-origin">`,
    alt && !preview ? LANGS.map(l => `<link rel="alternate" hreflang="${l}" href="${h(link(base, l, path))}">`).join('') + `<link rel="alternate" hreflang="x-default" href="${h(link(base, 'vi', path))}">` : '',
    !preview ? `<link rel="alternate" type="application/rss+xml" title="${h(t.rssTitle)}" href="${h(link(base, lang, path.startsWith('/p/') ? path + 'feed.xml' : '/feed.xml'))}">` : '',
    `<meta name="robots" content="${preview ? 'noindex,nofollow' : robots}">`,
    `<meta property="og:type" content="website"><meta property="og:site_name" content="DevOrbit"><meta property="og:locale" content="${L(lang) === 'en' ? 'en_US' : 'vi_VN'}">${alt && !preview ? `<meta property="og:locale:alternate" content="${L(lang) === 'en' ? 'vi_VN' : 'en_US'}">` : ''}<meta property="og:title" content="${h(title)}">`,
    `<meta property="og:description" content="${h(desc)}">${canon ? `<meta property="og:url" content="${h(canonical)}">` : ''}`,
    image ? `<meta property="og:image" content="${h(image)}">` : '',
    image && ogSize ? `<meta property="og:image:width" content="${ogSize[0]}"><meta property="og:image:height" content="${ogSize[1]}">` : '',
    image ? `<meta property="og:image:alt" content="${h(title)}">` : '',
    `<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}">`,
    `<meta name="twitter:title" content="${h(title)}"><meta name="twitter:description" content="${h(desc)}">`,
    image ? `<meta name="twitter:image" content="${h(image)}"><meta name="twitter:image:alt" content="${h(title)}">` : '',
    // JSON-LD: escape "<" để chuỗi không đóng được thẻ script.
    // Nhiều khối (ứng dụng + breadcrumb): mỗi khối một thẻ script riêng.
    ...[].concat(jsonLd || []).map(x => `<script type="application/ld+json">${JSON.stringify(x).replace(/</g, '\\u003c')}</script>`)
  ].filter(Boolean).join('\n');
  // GitHub Pages dùng chung 404.html. Dựng sẵn cả hai ngôn ngữ bằng cùng bộ điều hướng.
  function frame(lang, body) {
    const t = T[L(lang)], other = link(base, t.switchTo, path);
    return `<a class="skip" href="#main">${t.skip}</a>
<div class="cosmos" aria-hidden="true" data-sky="${h(assetUrl(base, 'sky.js'))}"><i class="aurora a1"></i><i class="aurora a2"></i><i class="aurora a3"></i><i class="amb"></i></div><div class="progress" aria-hidden="true"></div>
${preview ? '<p class="preview-banner" role="status">[PREVIEW — chưa công bố] Bản xem thử, khách chưa nhìn thấy.</p>' : ''}
<header class="site"><div class="bar"><a class="brand" href="${h(link(base, lang, '/'))}">${LOGO}<span>DevOrbit</span><span class="brand-sub">${t.brandSub}</span></a>
<button class="nav-expand" type="button" aria-expanded="false" aria-controls="main-nav nav-tools" hidden>${L(lang) === 'en' ? 'More' : 'Thêm'}</button><nav class="site-nav" id="main-nav" aria-label="${t.mainNav}"><a href="${h(link(base, lang, '/'))}#danh-muc"${activeNav('/') ? ' aria-current="page"' : ''}>${t.products}</a>${!preview ? `<a href="${h(link(base, lang, '/changelog/'))}"${activeNav('/changelog/') ? ' aria-current="page"' : ''}>${t.changelogNav}</a><a href="${h(link(base, lang, '/uses/'))}"${activeNav('/uses/') ? ' aria-current="page"' : ''}>${t.usesNav}</a>` : ''}<a href="${h(link(base, lang, '/labs/'))}"${activeNav('/labs/') ? ' aria-current="page"' : ''}>Labs</a><button type="button" class="lib-open" aria-haspopup="dialog" hidden><span aria-hidden="true">★</span><span>${L(lang) === 'en' ? 'Revisit' : 'Xem lại'}</span></button></nav><div class="nav-tools" id="nav-tools">${!preview && searchItems?.length ? SEARCH_BTN(t) : ''}${alt && !preview ? `<a class="lang" href="${h(other)}" hreflang="${t.switchTo}" lang="${t.switchTo}" aria-label="${t.switchLabel}"><span>${t.switchShort}</span></a>` : ''}${THEME_BTN(t)}</div></div></header>
<main id="main" tabindex="-1">${body}${showCredits && !preview ? horizonCta(profile, gh, author, t) : ''}</main>
<footer class="site"><p><span>© ${new Date().getFullYear()} ${h(author || 'DevOrbit')}</span>${gh ? ` · <a href="${h(gh)}" rel="noopener noreferrer me">GitHub</a>` : ''}${!preview ? ` · <a href="${h(link(base, lang, '/changelog/'))}">${t.changelogNav}</a> · <a href="${h(link(base, lang, '/uses/'))}">${t.usesNav}</a> · <a href="${h(link(base, lang, '/try/'))}">TRYME</a> · <a href="${h(link(base, lang, '/devlog/'))}">${L(lang) === 'en' ? 'Devlog' : 'Hậu trường'}</a> · <a href="${h(link(base, lang, '/feed.xml'))}">RSS</a>` : ''}</p></footer>`;
  }
  // Pha 4: public.js (defer) KHÔNG chặn vẽ nữa. Handler pagereveal/pageswap nằm trong theme.js — script chặn rất nhỏ trong <head>,
  // nên vẫn có mặt trước lần vẽ đầu (bắt reject của 3 promise chuyển cảnh => không lỗi console ViewTransition).
  return `<!doctype html><html lang="${L(lang)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
${meta}
${FAVICON}
<link rel="stylesheet" href="${h(assetUrl(base, 'public.css'))}">
${sectionCss ? `<link rel="stylesheet" href="${h(assetUrl(base, sectionCss))}">` : ''}
${!preview ? `<link rel="stylesheet" href="${h(assetUrl(base, 'discovery.css'))}">${pageAssets}${sampleAssets}<script defer src="${h(assetUrl(base, 'discovery.js'))}"></script>` : ''}
<script src="${h(assetUrl(base, 'theme.js'))}"></script><script src="${h(assetUrl(base, 'public.js'))}" defer></script>${SHOW_CV && activeNav('/uses/') ? `<script defer src="${h(assetUrl(base, 'profile.js'))}"></script>` : ''}${path.startsWith('/p/') ? `<script defer src="${h(assetUrl(base, 'product.js'))}"></script>` : ''}${body.includes('class="video-poster"') ? `<script defer src="${h(assetUrl(base, 'video.js'))}"></script>` : ''}${preview ? '' : prefetchRules(base)}</head>
<body id="top" data-command="${h(assetUrl(base, 'command.js'))}" data-dialogs="${h(assetUrl(base, 'dialogs.css'))}"${tone ? ` class="tone-${h(tone)}"` : ''}${analytics && !preview ? ` data-analytics="${h(analytics.endpoint)}" data-slug="${h(analytics.slug)}"` : ''}${COUNTER && !preview ? ` data-gc="${h(COUNTER + '/count')}"` : ''}>${frame(lang, body)}${!canon && lang === 'vi' ? `<template id="missing-en" data-title="${h(T.en.notFound)} · DevOrbit" data-description="${h(T.en.gone)}" data-rss="${h(T.en.rssTitle)}">${frame('en', missingPage(base, 'en'))}</template>` : ''}${!preview ? searchEmbed(searchItems, base, lang, canon ? path : '') + (searchItems?.length ? library(lang) : '') : ''}</body></html>`;
}

// Dòng mã nhỏ trên thẻ: phiên bản mới nhất (nếu có) + 2 công nghệ đầu — chỉ dữ liệu đã duyệt.
function specLine(p, lang = 'vi') {
  const v = (p.changelog || []).find(c => c.version)?.version;
  const parts = [v ? 'v' + v.replace(/^v/i, '') : '', ...(p.stack || []).slice(0, 2)].filter(Boolean);
  return parts.length ? `<p class="spec" aria-label="${T[L(lang)].specs}">${parts.map(h).join(' · ')}</p>` : '';
}
function vnDate(d) { return d.split('-').reverse().join('/'); }
function clip(s, n) { return s.length <= n ? s : s.slice(0, s.lastIndexOf(' ', n) > n * 0.6 ? s.lastIndexOf(' ', n) : n).replace(/[,;:.\s]+$/, '') + '…'; }
// Nhật ký phát triển ("Mission Log" 2 cột trên desktop: timeline trái + khung xem trước dính phải).
function devLogRows(items, max = 6) {
  return items.map(p => ({ p, c: (p.changelog || []).filter(c => c.date).sort((a, b) => b.date.localeCompare(a.date))[0] })).filter(r => r.c)
    .sort((a, b) => b.c.date.localeCompare(a.c.date) || a.p.name.localeCompare(b.p.name, 'vi')).slice(0, max);
}
function devLog(items, base, max = 6, lang = 'vi') {
  // Mỗi sản phẩm một dòng (mục có ngày mới nhất) => nhật ký phủ nhiều sản phẩm thay vì lặp một cái.
  const rows = devLogRows(items, max);
  if (!rows.length) return '';
  const t = T[L(lang)], first = rows[0], fp = first.p, fc = first.c;
  const firstHref = link(base, lang, pPath(fp.slug)) + '#thay-doi';
  const stage = `<aside class="log-stage tone-${h(fp.tone || 'blue')}" aria-label="${t.logStage}">
    <div class="log-stage-media">${fp.cover ? pic(fp.cover, ' alt="" loading="lazy" decoding="async" width="400" height="225"', SZ.card) : `<div class="cover-text" aria-hidden="true">${h(fp.name.slice(0, 1))}</div>`}</div>
    <p class="log-stage-meta"><span class="badge">${h(platformLabel(fp.platform, lang))}</span>${fc.version ? ` <span class="ver-pill">v${h(fc.version.replace(/^v/i, ''))}</span>` : ''} <time datetime="${h(fc.date)}">${h(fmtDate(fc.date, lang))}</time></p>
    <h3 class="log-stage-title">${h(fp.name)}</h3>
    <p class="log-stage-sum">${h(fp.summary)}</p>
    <p class="log-stage-note">${h(clip(fc.notes, 200))}</p>
    <a class="btn ghost log-stage-go" href="${h(firstHref)}">${t.logOpen}</a></aside>`;
  return `<section aria-labelledby="nhat-ky"><div class="sec-head"><h2 id="nhat-ky">${t.devLog}</h2><a class="sec-more" href="${h(link(base, lang, '/changelog/'))}">${t.changelogAll}</a></div><div class="log-grid"><ol class="log">${rows.map(({ p, c }, idx) => {
    const href = link(base, lang, pPath(p.slug)) + '#thay-doi';
    const ver = c.version ? 'v' + c.version.replace(/^v/i, '') : '';
    const mini = p.cover ? `<span class="log-mini" aria-hidden="true">${pic(p.cover, ' alt="" loading="lazy" decoding="async" width="96" height="54"', '96px')}</span>` : `<span class="log-mini log-mini-ch" aria-hidden="true">${h(p.name.slice(0, 1))}</span>`;
    return `<li class="tone-${h(p.tone || 'blue')}${idx === 0 ? ' is-active' : ''}" data-tone="${h(p.tone || 'blue')}" data-name="${h(p.name)}" data-sum="${h(p.summary)}" data-note="${h(clip(c.notes, 200))}" data-ver="${h(ver)}" data-date="${h(fmtDate(c.date, lang))}" data-iso="${h(c.date)}" data-pf="${h(platformLabel(p.platform, lang))}" data-href="${h(href)}"${p.cover ? ` data-cover="${h(previewCover(p.cover, 480))}"` : ''}>
    ${mini}<div class="log-entry"><time datetime="${h(c.date)}">${h(fmtDate(c.date, lang))}</time><p><a href="${h(href)}">${h(p.name)}</a>${c.version ? ` <code>${h(ver)}</code>` : ''}</p>
    <p>${h(clip(c.notes, 150))}</p></div></li>`;
  }).join('')}</ol>${stage}</div></section>`;
}
// Về mình: công nghệ dò trong stack đã duyệt theo danh sách cố định (không đoán từ chuỗi lạ), đếm số sản phẩm dùng.
// Đoạn giới thiệu chỉ có khi chủ dự án tự viết trong site-profile.json (about) — không có thì khối chỉ là "Công nghệ đã dùng".
const TECH = [
  ['Web', [['TypeScript', /typescript/i], ['JavaScript', /javascript/i], ['React', /\breact\b/i], ['Next.js', /next\.js/i], ['Vite', /\bvite\b/i],
    ['Tailwind CSS', /tailwind/i], ['Three.js', /three\.js/i], ['PWA', /\bpwa\b/i], ['IndexedDB', /indexeddb|dexie/i], ['Firebase', /firebase/i], ['Supabase', /supabase/i]]],
  ['Ứng dụng máy tính', [['Rust', /\brust\b/i], ['C# / .NET', /c#|\.net\b/i], ['C++', /\bc\+\+/i], ['Python', /\bpython\b/i], ['WPF', /\bwpf\b/i], ['Win32', /win32/i], ['Direct2D', /direct2d/i], ['macOS AppKit', /appkit/i]]],
  ['Game', [['Roblox Studio', /roblox/i], ['Luau', /\bluau\b/i], ['Godot', /godot/i], ['GDScript', /gdscript/i], ['GDShader', /gdshader/i]]]];
// Tên công nghệ chuẩn (đúng chữ trên chip) mà một sản phẩm dùng — đưa vào chỉ mục tìm để bấm chip là lọc đúng.
export function techNames(p) {
  return TECH.flatMap(([, list]) => list.filter(([, re]) => (p.stack || []).some(s => re.test(s))).map(([name]) => name));
}
export function techGroups(items) {
  return TECH.map(([group, list]) => [group, list.map(([name, re]) => [name, items.filter(p => (p.stack || []).some(s => re.test(s))).length])
    .filter(([, n]) => n).sort((a, b) => b[1] - a[1])]).filter(([, l]) => l.length);
}
// Mọi đoạn dạng "Nhãn: nội dung" (vd. Học vấn, Kinh nghiệm) => ô thông tin gọn; còn lại là đoạn văn.
function bio(about) {
  if (!about.length) return '';
  const facts = about.map(t => t.match(/^([^:]{2,24}):\s+(.+)$/));
  return facts.every(Boolean)
    ? `<dl class="facts">${facts.map(m => `<div><dt>${h(m[1])}</dt><dd>${h(m[2])}</dd></div>`).join('')}</dl>`
    : `<div class="bio">${about.map(t => `<p>${h(t)}</p>`).join('')}</div>`;
}
function aboutBlock(items, profile, lang = 'vi', base = '') {
  const t = T[L(lang)], groups = techGroups(items).map(([g, list]) => [g, list.slice(0, 4)]), about = (L(lang) === 'en' && profile?.en?.about?.length ? profile.en.about : profile?.about) || [];
  if (!groups.length && !about.length) return '';
  const tech = groups.length ? `<div class="tech">${groups.map(([g, l]) => `<div><h3>${h(g === 'Ứng dụng máy tính' ? t.desktop : g)}</h3><ul class="chips">${l.map(([name, n]) =>
    `<li data-q="${h(name)}">${h(name)} <span class="n">${t.projects(n)}</span></li>`).join('')}</ul></div>`).join('')}</div>` : '';
  const more = base ? `<p class="about-more"><a class="btn ghost" href="${h(link(base, lang, '/uses/'))}">${t.usesMore}</a>${SHOW_CV && about.length ? ` <a class="btn ghost" href="${h(link(base, lang, '/uses/'))}#cv">${L(lang)==='en'?'View CV':'Xem CV'}</a>` : ''}</p>` : '';
  return `<section class="about" aria-labelledby="ve-minh"><h2 id="ve-minh">${about.length ? t.aboutMe : t.techUsed}</h2>
    ${bio(about)}${tech ? `<p class="tech-hint" hidden>${t.techHint}</p>` + tech : ''}${more}</section>`;
}
// Liên hệ: chỉ link chủ dự án tự khai (https/mailto đã kiểm ở config).
function contactList(contacts, lang = 'vi') {
  if (!contacts?.length) return '';
  return `<ul class="contact" aria-label="${T[L(lang)].contact}">${contacts.map(c => `<li><a class="btn ghost" href="${h(c.url)}"${c.url.startsWith('mailto:') ? '' : ' rel="noopener noreferrer me"'}>${h(c.label)}</a></li>`).join('')}</ul>`;
}

// Ảnh nhẹ: ảnh có trong media/variants.json được bọc <picture> với bản WebP nhiều cỡ (srcset + sizes);
// trình duyệt không đọc WebP dùng ảnh JPG gốc trong <img>. CSS đặt picture{display:contents} nên bố cục/selector giữ nguyên.
let VARIANTS = null;
export function setMediaVariants(map) { VARIANTS = map instanceof Map ? map : null; }
function previewCover(url, width) {
  const ws = VARIANTS?.get(url);
  return ws?.includes(width) && width < ws.at(-1) ? url.slice(0, -4) + '-' + width + '.webp' : url;
}
function srcsetOf(url) {
  const ws = VARIANTS?.get(url);
  if (!ws) return '';
  const stem = url.slice(0, -4), full = ws[ws.length - 1];
  return ws.map(w => `${stem}${w === full ? '' : '-' + w}.webp ${w}w`).join(', ');
}
function pic(url, attrs, sizes) {
  const height = VARIANTS?.heights?.get(url);
  if (height && !attrs.includes(' width=')) attrs += ` width="${VARIANTS.get(url).at(-1)}" height="${height}"`;
  const tag = `<img src="${h(url)}"${attrs}>`;
  const ss = srcsetOf(url);
  return ss ? `<picture><source type="image/webp" srcset="${h(ss)}" sizes="${sizes}">${tag}</picture>` : tag;
}
const SZ = { card: '(min-width:1000px) 540px, (min-width:640px) 50vw, 92vw', poster: '(min-width:860px) 584px, calc(100vw - 32px)',
  hero: '(min-width:1000px) min(526px, calc(54vw - 78px)), calc(100vw - 62px)', first: '(min-width:1120px) 1088px, 94vw', thumb: '(min-width:640px) 270px, 46vw', box: '100vw', pn: '120px' };

function latestLogDate(p) {
  return (p.changelog || []).map(c => c.date || '').filter(Boolean).sort().at(-1) || '';
}
function badge(text, cls = '') { return `<span class="badge ${cls}">${h(text)}</span>`; }
// Phân nhóm theo slug để cả hai ngôn ngữ luôn lọc giống nhau.
const NEEDS = {
  work: ['Làm việc hiệu quả', 'Productivity', ['piewheel', 'dynamic-island-windows', 'remote-intern-finder', 'desktop-pet', 'sense']],
  create: ['Sáng tạo nội dung', 'Create content', ['voice-studio', 'motion-control-studio']],
  learn: ['Học tập', 'Learning', ['studyos', 'linh-lam-english', 'celestia-lab']],
  plan: ['Quản lý đời sống', 'Daily life', ['make-tour-plan', 'money-management', 'happy-meal', 'our-little-universe']],
  play: ['Chơi game', 'Gaming', []],
  other: ['Khác', 'Other', []]
};
function needOf(p) {
  if (p.platform === 'game') return 'play';
  return Object.keys(NEEDS).find(k => NEEDS[k][2].includes(p.slug)) || 'other';
}
export function relatedProducts(pub, items, prev, next) {
  const skip = new Set([pub.slug, prev?.slug, next?.slug]);
  const need = needOf(pub);
  const score = p => (need !== 'other' && needOf(p) === need ? 4 : 0) + (p.platform === pub.platform ? 2 : 0);
  return items.filter(p => !skip.has(p.slug) && score(p))
    .sort((a, b) => score(b) - score(a) || Number(b.status === 'released') - Number(a.status === 'released'))
    .slice(0, 3);
}

function quickButton(p, lang) {
  const t = T[L(lang)];
  const video = p.video && !p.video.startsWith('youtube:') ? ` data-clip="${h(p.video)}"${p.slug === 'piewheel' ? ' data-click-only' : ''}` : '';
  const v = (p.changelog || []).find(c => c.version)?.version;
  const specs = [v ? 'v' + v.replace(/^v/i, '') : '', ...(p.stack || []).slice(0, 4)].filter(Boolean);
  const specAttr = specs.length ? ` data-specs="${h(JSON.stringify(specs))}"` : '';
  const demoAttr = p.demo ? ` data-demo="${h(p.demo)}"` : '';
  return `<button type="button" class="quick-open" hidden aria-haspopup="dialog" aria-label="${h(t.quick + ' · ' + p.name)}" data-info="${h(platformLabel(p.platform, lang) + ' · ' + statusLabel(p.status, lang))}" data-highlights="${h(JSON.stringify((p.features || []).slice(0, 3)))}"${specAttr}${demoAttr}${video}>${t.quick}</button>`;
}

function universeDialog(items, base, lang) {
  const t = T[L(lang)];
  const rings = orbitRings(items);
  const options = rings.map((ring, i) => ring.map(p =>
    `<option value="${h(link(base, lang, pPath(p.slug)))}" data-ring="${i}" data-platform="${h(p.platform)}" data-cover="${h(previewCover(p.cover, 480) || '')}">${h(p.name)}</option>`
  ).join('')).join('');
  const label = r => RINGS[r].filter(k => rings[r].some(p => p.platform === k)).map(k => platformLabel(k, lang)).join(' · ');
  const legend = rings.map((list, r) => list.length ? `<li class="pf-${RINGS[r][0]}">${h(label(r))} <b>${list.length}</b></li>` : '').join('');
  return `<dialog class="universe" data-tools="${h(assetUrl(base, 'map.js'))}" aria-labelledby="universe-title">
    <div class="preview-head"><strong id="universe-title">${t.universe}</strong><button type="button" class="preview-close" autofocus>${t.close}</button></div>
    <div class="universe-body"><div class="star-stage"><div class="star-map"><b class="planet" aria-hidden="true"></b></div>${legend ? `<ul class="star-legend" aria-label="${h(t.universeLegend)}">${legend}</ul>` : ''}</div>
    <div class="star-panel"><label for="star-pick">${t.pick}</label><select id="star-pick">${options}</select>
    <div aria-live="polite" aria-atomic="true"><img alt="" width="640" height="360" hidden><p class="eyebrow"></p><h2></h2><p class="preview-summary"></p></div>
    <a class="btn primary">${t.viewDetails}</a></div></div></dialog>`;
}

function quickDialog(t) {
  return `<dialog class="preview-dialog" aria-labelledby="preview-name">
    <div class="preview-head"><strong>${t.quick}</strong><button type="button" class="preview-close" autofocus>${t.close}</button></div>
    <div class="preview-content"><div class="preview-art"></div><p class="eyebrow"></p><h2 id="preview-name"></h2>
    <p class="preview-summary"></p><p class="preview-specs" hidden></p><ul></ul>
    <div class="preview-actions"><a class="btn primary preview-go">${t.viewDetails}</a><a class="btn ghost preview-demo" rel="noopener noreferrer" hidden>${t.demoLive}</a></div></div></dialog>`;
}

function relatedReason(pub, p, lang) {
  const t = T[L(lang)];
  const sameNeed = needOf(pub) !== 'other' && needOf(pub) === needOf(p);
  const samePf = pub.platform === p.platform;
  if (sameNeed && samePf) return `${t.relReasonSame} · ${NEEDS[needOf(p)][L(lang) === 'en' ? 1 : 0]}`;
  if (sameNeed) return `${t.relReasonNeed} · ${NEEDS[needOf(p)][L(lang) === 'en' ? 1 : 0]}`;
  if (samePf) return `${t.relReasonPf} · ${platformLabel(p.platform, lang)}`;
  return '';
}

function accessLabel(p, lang) {
  const en = L(lang) === 'en';
  if (p.demo) return en ? 'Try online' : 'Dùng trực tuyến';
  if (p.slug === 'our-little-universe') return en ? 'Private · Preview' : 'Riêng tư · Xem mẫu';
  if (p.gettingStarted?.some(s => /roblox studio|\.rbxlx/i.test(s))) return 'Roblox Studio';
  if (p.slug === 'piewheel') return 'Windows · macOS';
  return platformLabel(p.platform, lang);
}

function card(p, base, extra = '', linkAttr = '', cls = '', lang = 'vi', reason = '') {
  // "Stretched link": link chỉ bọc tên (trình đọc màn hình đọc gọn), lớp phủ CSS làm cả card bấm được.
  return `<li class="card tone-${h(p.tone || 'blue')}${cls}"${extra}><div class="media">${p.cover ? pic(p.cover, ' alt="" loading="lazy" decoding="async" width="400" height="225"', 'auto, ' + (cls.includes(' b-') ? '(max-width:639px) 112px, ' : '') + SZ.card) : '<div class="cover-text" aria-hidden="true">' + h(p.name.slice(0, 1)) + '</div>'}</div>
    <p class="card-badges">${badge(accessLabel(p, lang))} ${badge(statusLabel(p.status, lang), 'st-' + p.status)}</p>
    ${reason ? `<p class="rel-reason">${h(reason)}</p>` : ''}<h3><a href="${h(link(base, lang, pPath(p.slug)))}"${linkAttr}>${h(p.name)}</a></h3>
    <p class="card-sum">${h(p.summary)}</p>
    ${specLine(p, lang)}<p class="card-tags">${quickButton(p, lang)}</p></li>`;
}

// Banner "Nổi bật" kiểu poster phim: nền là chính ảnh bìa phóng lớn + làm mờ (trải hết bề ngang), ảnh bìa nét đứng nguyên
// tỉ lệ 16:9 (bìa có chữ — không cắt). Vẫn là .card: dùng chung link phủ cả khối, viền focus, ảnh bìa bay khi chuyển trang.
// "Xem chi tiết" chỉ là hình dáng nút (aria-hidden) nằm dưới link phủ => bấm vào đâu cũng mở trang sản phẩm.
function poster(p, base, cls = '', lang = 'vi', first = false) {
  const sizes = first ? SZ.poster : '(max-width:719px) 31vw, ' + SZ.poster;
  const v = (p.changelog || []).find(c => c.version)?.version;
  const blurb = p.slug === 'our-little-universe'
    ? (lang === 'en' ? 'A private keepsake for two. Open a fictional letter or browse the anonymized album.' : 'Cuốn hồi ký riêng của hai người. Mở một lá thư hư cấu hoặc xem những trang album đã ẩn danh.')
    : p.summary;
  const credits = [v ? 'v' + v.replace(/^v/i, '') : '', ...(p.stack || []).slice(0, 2)].filter(Boolean);
  return `<div class="card poster tone-${h(p.tone || 'blue')}${cls}">${p.cover ? `<div class="poster-bg" aria-hidden="true">${pic(p.cover, ' alt="" loading="lazy" decoding="async" width="400" height="225"', sizes)}</div>` : ''}
    <div class="poster-body">${p.category ? `<p class="eyebrow">${h(p.category)}</p>` : ''}
    <h3><a href="${h(link(base, lang, pPath(p.slug)))}">${h(p.name)}</a></h3>
    ${credits.length ? `<p class="poster-credits" aria-label="${T[L(lang)].specs}">${credits.map(x => `<span>${h(x)}</span>`).join('')}</p>` : ''}
    <p class="poster-sum">${h(blurb)}</p>
    <p>${badge(accessLabel(p, lang))} ${badge(statusLabel(p.status, lang), 'st-' + p.status)}</p>
    <span class="btn primary" aria-hidden="true">${T[L(lang)].viewDetails}</span> ${quickButton(p, lang)}</div>
    <div class="media">${p.cover ? pic(p.cover, first ? ' alt="" fetchpriority="high" width="1600" height="900"' : ' alt="" loading="lazy" decoding="async" width="1600" height="900"', sizes) : '<div class="cover-text" aria-hidden="true">' + h(p.name.slice(0, 1)) + '</div>'}</div></div>`;
}
// Lưới bento (màn rộng, 6 cột): hàng 2 thẻ lớn (3+3) xen hàng 3 thẻ nhỏ (2+2+2), luôn lấp kín hàng cuối.
// Kích thước tính theo đủ danh sách; khi đang lọc (một số thẻ ẩn) lưới mang .flat => trở về cột đều.
export function bentoSizes(n) {
  if (n < 2) return n ? ['w'] : [];
  const rows = [];
  for (let left = n; left > 0;) {
    const want = rows.length % 2 ? 3 : 2;
    if (left >= want) { rows.push(want); left -= want; }
    else if (left === 2) { rows.push(2); left = 0; }
    else { rows.push(...(rows.pop() === 3 ? [2, 2] : [3])); left = 0; } // dư 1: gộp với hàng trước (3+1 = 2+2, 2+1 = 3)
  }
  return rows.flatMap(r => Array(r).fill(r === 2 ? 'l' : 's'));
}

// ---------- Trang chủ / danh mục ----------
// staticSite: bản xuất tĩnh — không có máy chủ xử lý ?q=: ô tìm để hidden, /public.js bật và lọc ngay trên trang
// (tắt JS => không có ô tìm vô tác dụng). Lọc nền tảng dùng trang /c/<nền tảng>/ dựng sẵn.
// Lưới luôn chứa mọi sản phẩm của danh mục; thẻ không khớp ?q= mang hidden. data-k = chữ đã bỏ dấu để JS lọc giống máy chủ.
// Thứ tự hiển thị chung: nổi bật trước, rồi theo order, rồi tên (trang chủ và nút "trước / tiếp theo" dùng chung).
const FEATURE_MAX = 2;
export function catalogOrder(items) {
  // Chỉ ưu tiên hồi ký khi chủ trang đã ghim và sản phẩm còn công khai.
  const rank = p => !p.featured ? 0 : p.slug === 'our-little-universe' ? 2 : 1;
  return [...items].sort((a, b) => rank(b) - rank(a) || a.order - b.order || a.name.localeCompare(b.name, 'vi'));
}
function windowsCompareBlock(inCat, downloadsMap, base, lang) {
  if (!inCat || inCat.length < 2) return '';
  const t = T[L(lang)];
  const rows = inCat.map(p => {
    const dls = sortDownloads(downloadsMap[p.slug] || []);
    const winDl = dls.find(d => d.os === 'windows');
    const anyDl = winDl || dls[0];
    const preset = Object.hasOwn(TRYME_PRESET, p.slug) ? TRYME_PRESET[p.slug] : '';
    const tryCell = preset
      ? `<a class="win-cmp-try" href="${h(link(base, lang, '/try/') + '?app=' + preset)}">${h(t.winCmpYesTry)} →</a>`
      : `<a href="${h(link(base, lang, pPath(p.slug)) + '#sample')}">${h(t.winCmpPageSample)}</a>`;
    const dlCell = anyDl
      ? `<span>v${h(String(anyDl.version || '').replace(/^v/i, ''))}${anyDl.size ? ' · ' + h(fmtSize(anyDl.size)) : ''}</span>`
      : `<small>${h(t.winCmpSourceOnly)}</small>`;
    const signCell = winDl ? h(winDl.sha256 ? t.winCmpUnsigned : t.winCmpUnsignedNoSha) : '—';
    const techCell = (p.stack || []).slice(0, 3).map(h).join(' · ') || '—';
    return `<tr>
      <th scope="row"><a href="${h(link(base, lang, pPath(p.slug)))}">${h(p.name)}</a></th>
      <td>${techCell}</td>
      <td>${tryCell}</td>
      <td>${dlCell}</td>
      <td>${signCell}</td>
    </tr>`;
  }).join('');
  return `<section class="win-compare" aria-labelledby="win-cmp-h"><h2 id="win-cmp-h">${h(t.winCmpTitle)}</h2><p class="win-cmp-lead">${h(t.winCmpLead)}</p><div class="table-wrap"><table><thead><tr><th scope="col">${h(t.winCmpApp)}</th><th scope="col">${h(t.winCmpTech)}</th><th scope="col">${h(t.winCmpTry)}</th><th scope="col">${h(t.winCmpDl)}</th><th scope="col">${h(t.winCmpSign)}</th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
}
export function renderCatalog({ items: raw, downloadsMap = {}, author, base, cat = '', q = '', normalize, staticSite = false, profile = null, lang = 'vi' }) {
  const t = T[L(lang)], items = raw.map(p => withClip(localize(p, lang), base, lang));
  const sorted = catalogOrder(items);
  // Ghim tối đa FEATURE_MAX sản phẩm lên khối "Nổi bật" (ngang hàng nhau, banner thứ hai đảo bên ảnh/chữ).
  const url = tail => link(base, lang, '/' + tail);
  const featured = sorted.filter(p => p.featured).slice(0, FEATURE_MAX);
  const nq = staticSite ? '' : normalize(q || '').trim().replace(/\s+/g, ' ');
  // Pha 4: chỉ mục tìm có cả công nghệ (stack + tên chuẩn của chip "Công nghệ đã dùng") => tìm "Rust", ".NET", "Godot" ra ngay.
  const key = p => searchKey(p, normalize);
  const inCat = sorted.filter(p => !cat || p.platform === cat);
  // Cùng quy tắc với rank trong public.js. Tránh ghép “tiếng Việt” và “thu chi” thành “viết thư”.
  const phrase = nq.replace(/-/g, ' ');
  const parts = [...new Set(phrase.split(' ').filter(Boolean))];
  const hit = p => {
    if (!nq) return true;
    const k = key(p);
    if (/^(ai|it|ui|ux|vr|ar)$/.test(nq)) return k.split(/[^a-z0-9]+/).includes(nq);
    if (k.includes(nq) || (phrase !== nq && k.includes(phrase))) return true;
    if (parts.length < 2) return false;
    const tokens = new Set(k.split(' ; ', 1)[0].split(/[^a-z0-9+#.]+/));
    return parts.every(word => tokens.has(word));
  };
  const shown = inCat.filter(hit).length;
  // Trang chủ đang hiện banner => thẻ của sản phẩm nổi bật ẩn khỏi lưới bento (không lặp), vẫn ở trong lưới để tìm/lọc ra được.
  const dupOf = p => !cat && !q && featured.includes(p);
  const nonDupCount = inCat.filter(p => !dupOf(p)).length;
  const foldLimit = !cat && !q && nonDupCount > 10 ? 10 : 0;
  const sizes = bentoSizes(nonDupCount);
  let si = 0;
  const catPath = k => (k ? `/c/${k}/` : '/');
  // Chỉ hiện bộ lọc có sản phẩm (không tạo trang rỗng/liên kết chết ở bản tĩnh).
  const present = new Set(items.map(p => p.platform));
  const filters = [['', t.all, items.length], ...Object.keys(PLATFORM_LABEL).filter(k => present.has(k) || k === cat).map(k => [k, platformLabel(k, lang), items.filter(p => p.platform === k).length])].map(([k, label, n]) => {
    const href = link(base, lang, catPath(k)) + (q && !staticSite ? '?' + new URLSearchParams({ q }).toString() : '');
    return `<li><a href="${h(href)}" data-pf-key="${h(k)}"${k === cat ? ' aria-current="page"' : ''}>${h(label)} <small class="f-cnt">(${n})</small></a></li>`;
  }).join('');
  // Số liệu đếm thẳng từ danh sách đã duyệt — không số ước đoán.
  const released = items.filter(p => p.status === 'released').length;
  const stats = items.length ? `<ul class="stats" aria-label="${t.overview}"><li><b>${items.length}</b>${t.nProducts}</li><li><b>${present.size}</b>${t.nPlatforms}</li>${released ? `<li><b>${released}</b>${t.nReleased}</li>` : ''}</ul>` : '';
  const contactsHtml = contactList(profile?.contacts, lang);
  const showPins = !cat && !q && featured.length > 0;
  const en = L(lang) === 'en';
  const letter = showPins && featured.some(p => p.slug === 'our-little-universe');
  const heroHref = letter ? url('p/our-little-universe/#sample') : showPins ? '#noi-bat' : '#danh-muc';
  const heroLabel = letter ? (en ? 'Open a sample letter' : 'Mở thư mẫu') : showPins ? (en ? 'Featured projects' : 'Xem dự án nổi bật') : t.explore;
  const wheel = !cat && items.some(p => p.slug === 'piewheel');
  const tryWheel = wheel ? `<a class="btn ghost" href="${h(url('labs/#piewheel'))}">${en ? 'Try PieWheel' : 'Thử PieWheel'}</a>` : '';
  const heroActions = items.length || contactsHtml ? `<div class="hero-actions">${items.length ? `<a class="btn primary hero-go" href="${h(heroHref)}">${heroLabel}</a>${tryWheel}<button type="button" class="universe-open" hidden aria-haspopup="dialog"><span aria-hidden="true">⛶</span> ${t.universe}</button>` : ''}${contactsHtml}</div>` : '';
  const statusesPresent = new Set(items.map(p => p.status));
  const statusBtns = statusesPresent.size >= 2
    ? `<div class="status-pills" role="group" aria-label="${h(t.statusFilter)}">${[['', t.all, inCat.length], ...Object.keys(STATUS_LABEL).filter(k => statusesPresent.has(k)).map(k => [k, statusLabel(k, lang), inCat.filter(p => p.status === k).length])].map(([k, lb, n]) =>
      `<button type="button" class="st-pill" data-st="${h(k)}" data-lbl="${h(lb)}" aria-pressed="${k === '' ? 'true' : 'false'}">${h(lb)} <small class="f-cnt">(${n})</small></button>`).join('')}</div>`
    : '';
  const sortCtrl = inCat.length >= 2
    ? `<label class="sort-wrap"><span>${h(t.sortLabel)}</span><select id="cat-sort" aria-label="${h(t.sortLabel)}"><option value="default">${h(t.sortFeatured)}</option><option value="updated">${h(t.sortUpdated)}</option><option value="name">${h(t.sortName)}</option></select></label>`
    : '';
  const needs = new Set(items.map(needOf));
  const needCtrl = needs.size > 1 ? `<label class="sort-wrap"><span>${t.need}</span><select id="cat-need"><option value="">${t.all} (${inCat.length})</option>${Object.keys(NEEDS).filter(k => needs.has(k)).map(k => {
    const lbl = NEEDS[k][L(lang) === 'en' ? 1 : 0];
    const cnt = inCat.filter(p => needOf(p) === k).length;
    return `<option data-lbl="${h(lbl)}" value="${k}">${lbl} (${cnt})</option>`;
  }).join('')}</select></label>` : '';
  const hasTools = !!(statusBtns || needCtrl || sortCtrl);
  const filterBtnHtml = hasTools ? `<button type="button" class="filter-toggle" aria-expanded="false" aria-controls="catalog-tools" hidden>${h(t.filterToggle)}<span class="ft-badge" hidden>0</span></button>` : '';
  const toolsHtml = hasTools ? `<div class="catalog-tools" id="catalog-tools" hidden>${statusBtns}${needCtrl}${sortCtrl}</div>` : '';
  const pinnedHint = !cat && !q && featured.length ? `<p class="pinned-note"><a href="#noi-bat">${h(t.pinnedJump)}</a> · ${h(featured.map(p => p.name).join(' · '))}</p>` : '';
  const initialCount = showPins
    ? (en ? `${shown - featured.length} more projects · ${featured.length} featured` : `${shown - featured.length} dự án khác · ${featured.length} nổi bật`)
    : `${shown} / ${items.length} ${t.nProducts}`;
  const tagline = wheel && letter
    ? (en ? 'I build study apps, desktop tools and games. Open a sample letter or try a menu with a single gesture.' : 'Mình làm app học tập, tiện ích máy tính và game. Mời bạn mở thư mẫu hoặc thử menu bằng một cử chỉ.')
    : (en && profile?.en?.tagline) || profile?.tagline || t.defaultRole;
  const intro = cat
    ? `<header class="category-intro sky-head">${scene('orbit')}<p class="eyebrow">${h(author || 'DevOrbit')}</p>
        <h1 class="glow-title">${inCat.length} ${h(cat === 'game' ? (en && inCat.length !== 1 ? 'games' : 'game') : cat === 'windows' ? (en ? 'desktop apps' : 'ứng dụng máy tính') : cat === 'web' ? (en ? 'web apps' : 'ứng dụng web') : t.products)}</h1>
        <p>${h([...new Set(inCat.flatMap(p => cat === 'game' && (p.downloads || []).some(d => d.os === 'windows') ? ['Windows'] : accessLabel(p, lang).split(' · ')))].join(' · '))}</p></header>`
    : `<section class="hero${items.length ? ' orbiting' : ''}"${items.length ? ` data-orbit-hint="${h(t.orbitHint)}"` : ''}>${items.length ? productOrbits(items, base, lang) : ORBITS}<p class="eyebrow">${t.eyebrow}</p><h1 class="glow-title">${h(author || t.products)}</h1><p class="role">${h(tagline)}</p>${heroActions}<div class="return-slot"></div><span class="cue" aria-hidden="true"></span></section>`;
  const body = `${intro}
  ${cat === 'windows' && !q ? windowsCompareBlock(inCat, downloadsMap, base, lang) : ''}
  ${showPins ? `<section class="feature" aria-labelledby="noi-bat"><h2 id="noi-bat">${t.featured}</h2>${featured.map((p, i) => poster(p, base, i % 2 ? ' alt' : '', lang, i === 0)).join('')}</section>` : ''}
  ${showPins ? homeTrial(items, url, lang) : ''}${showPins && items.length > featured.length ? `<aside class="spotlight" hidden><strong>${en ? 'Project of the week' : 'Dự án tuần này'}</strong></aside>` : ''}
  <section aria-labelledby="danh-muc" class="catalog"><h2 id="danh-muc">${t.catalog}</h2>${cat ? '' : stats}
  <div class="catalog-bar">
  <nav aria-label="${t.filterBy}"><ul class="filters">${filters}</ul></nav>
  <form class="search" method="get" action="${h(link(base, lang, catPath(cat)))}" role="search" data-live${staticSite ? ' hidden' : ''}>
    <label for="q">${t.search}</label><span class="q-wrap">${ICON_SEARCH}<input id="q" name="q" type="search" value="${h(q)}" placeholder="${h(t.searchPh)}" maxlength="80" autocomplete="off" aria-keyshortcuts="/"><kbd class="kbd" aria-hidden="true">/</kbd><button type="button" class="q-clear" aria-label="${t.clearQ}" title="${t.clearQ}" hidden>${ICON_X}</button></span>
    ${filterBtnHtml}<button type="submit">${t.searchBtn}</button></form>
  </div>
  ${toolsHtml}
  <div class="catalog-status"><p class="count" role="status" data-total="${items.length}" data-unit="${t.nProducts}">${h(initialCount)}</p>${pinnedHint}<div class="catalog-links" hidden></div></div>
  <div class="active-chips" data-clear-need="${h(t.filterClearNeed)}" data-clear-st="${h(t.filterClearSt)}" hidden></div>
  ${inCat.length ? `<ul class="grid bento${shown < inCat.length ? ' flat' : ''}"${foldLimit ? ` data-fold-limit="${foldLimit}"` : ''}>${inCat.map((p, idx) => {
    const isDup = dupOf(p), sz = isDup ? ' b-s dup' : ' b-' + sizes[si++], spot = !isDup && si === 1;
    const meta = ` data-platform="${h(p.platform)}" data-st="${h(p.status)}" data-need="${needOf(p)}" data-upd="${h(latestLogDate(p))}" data-ord="${idx}" data-name="${h(p.name)}"${spot ? ' data-spot="1"' : ''}`;
    return card(p, base, ` data-k="${h(key(p))}"${hit(p) ? '' : ' hidden'}`, meta, sz, lang);
  }).join('')}</ul>${foldLimit ? `<div class="catalog-more" hidden><button type="button" class="btn ghost catalog-more-btn" aria-expanded="false" data-more-tpl="${h(t.catalogMoreTpl)}" data-less-tpl="${h(t.catalogLessTpl)}"></button></div>` : ''}` : ''}
  <p class="empty"${shown ? ' hidden' : ''}>${t.empty} <a class="btn ghost show-all" href="${h(link(base, lang, '/'))}#danh-muc">${t.showAll}</a></p>
  </section>
  ${items.length ? quickDialog(t) + (cat ? '' : universeDialog(sorted, base, lang)) : ''}
  ${!cat && !q ? homeLinks(items, url, lang) + latestLink(items, url, lang) + devLog(items, base, 3, lang) + aboutBlock(items, profile, lang, base) : ''}`;
  const desc = cat
    ? (inCat.length ? t.catDesc(inCat.length, platformLabel(cat, lang), author) : t.none)
    : (items.length ? t.desc(items.length, author) + (wheel ? (en ? '. Explore study apps, desktop tools and games. Try PieWheel in your browser.' : '. Khám phá app học tập, tiện ích máy tính và game. Thử PieWheel ngay trên trình duyệt.') : '') : t.none);
  const title = (author || 'DevOrbit') + ' · ' + (cat ? t.catTitle(platformLabel(cat, lang)) : t.products);
  // Giữ ảnh sản phẩm cho từng danh mục, nhận diện riêng cho trang chủ.
  const ogImage = cat ? (inCat.find(p => p.cover)?.cover || shareImage(base, 'home')) : shareImage(base, 'home');
  const itemListLd = inCat.length ? {
    '@context': 'https://schema.org', '@type': 'ItemList',
    name: cat ? t.catTitle(platformLabel(cat, lang)) : t.catalog,
    numberOfItems: inCat.length,
    itemListElement: inCat.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p.name, url: link(base, lang, pPath(p.slug)) }))
  } : null;
  const catBreadLd = cat ? {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: t.crumbHome, item: link(base, lang, '/') },
      { '@type': 'ListItem', position: 2, name: platformLabel(cat, lang), item: link(base, lang, catPath(cat)) }
    ]
  } : null;
  const jsonLd = [itemListLd, catBreadLd].filter(Boolean);
  return shell({ title, desc, path: catPath(cat), base, body, image: ogImage, jsonLd: jsonLd.length ? jsonLd : undefined, robots: q ? 'noindex,follow' : 'index,follow', author, lang, profile, searchItems: raw });
}

// Trang chuyển hướng tĩnh cho slug cũ đã duyệt (hosting tĩnh không có 301).
export function renderRedirect(base, path) {
  const to = abs(base, path);
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Đã chuyển địa chỉ</title>
<link rel="canonical" href="${h(to)}"><meta name="robots" content="noindex,follow"><meta http-equiv="refresh" content="0; url=${h(to)}"></head>
<body><p>Trang đã chuyển tới <a href="${h(to)}">${h(to)}</a>.</p></body></html>`;
}

function fmtSize(n) { if (!n) return ''; return n >= 1048576 ? (n / 1048576).toFixed(1) + ' MiB' : Math.ceil(n / 1024) + ' KiB'; }
function fmtDuration(s) { return s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : ''; }
// Mục phụ: gập sẵn để trang gọn; tiêu đề vẫn là h2 (trong summary) để trình đọc màn hình duyệt theo tiêu đề.
function folded(id, title, inner) {
  return `<section aria-labelledby="${id}" class="fold"><details><summary><h2 id="${id}">${h(title)}</h2></summary>${inner}</details></section>`;
}

function videoBlock(p, t) {
  if (!p.video) return '';
  const yt = p.video.startsWith('youtube:') ? p.video.slice(8) : null;
  const sourceUrl = yt ? `https://www.youtube.com/watch?v=${yt}` : p.video;
  const dur = fmtDuration(p.videoDuration);
  // Không iframe/video khi tải trang: chỉ poster + link. JS thay bằng trình phát sau khi khách bấm.
  return `<section id="video" aria-labelledby="video-h"><h2 id="video-h">${h(p.clipKind || t.demoVideo)}${dur ? ` <small>(${dur})</small>` : ''}</h2>
    <a class="video-poster" data-ev="video_start" href="${h(sourceUrl)}" data-video="${h(p.video)}" data-title="${h(p.name)}" data-fail="${h(t.videoFail)}" rel="noopener noreferrer">
      ${p.poster ? pic(p.poster, ` alt="${h(t.videoPreview(p.name))}" loading="lazy" decoding="async" width="800" height="450"`, SZ.first) : ''}
      <span class="play">${t.play}</span></a>
    <p><a href="${h(sourceUrl)}" data-ev="video_start" rel="noopener noreferrer">${t.openVideo}</a></p>
    ${p.videoCaption ? `<details><summary>${t.transcript}</summary><p>${h(p.videoCaption)}</p></details>` : ''}
  </section>`;
}

function galleryBlock(p, t) {
  if (!p.media.length) return '';
  const n = p.media.length;
  // Ảnh đầu lớn trải hết bề ngang, các ảnh còn lại xếp một dải đều bên dưới (c<số ảnh còn lại> => số cột, không ảnh lẻ hàng).
  const thumbs = p.media.map((m, i) => `<li><a id="thumb-${i + 1}" href="#anh-${i + 1}">${pic(m.url, ` alt="${h(m.description)}" loading="lazy" decoding="async" width="${i ? 320 : 1600}" height="${i ? 180 : 900}"`, i ? SZ.thumb : SZ.first)}</a></li>`).join('');
  // Lightbox bằng :target — chạy cả khi tắt JS. JS thêm phím ←/→/Esc, vuốt, zoom 1:1 và trả focus.
  const boxes = p.media.map((m, i) => {
    // Dùng chung một dải thumbnail. Không có JS vẫn còn Trước, Sau và lưới ảnh.
    const strip = i === 0 && n > 1 ? `<nav class="lb-strip" aria-label="${h(t.lbStrip)}">${p.media.map((x, j) =>
      `<a href="#anh-${j + 1}"${j === i ? ' aria-current="true"' : ''} aria-label="${h(`${t.image} ${j + 1}/${n}: ${x.description}`)}">${pic(x.url, ' alt="" loading="lazy" decoding="async" width="96" height="54"', '96px')}</a>`).join('')}</nav>` : '';
    return `<div class="lightbox" id="anh-${i + 1}" role="dialog" aria-modal="true" aria-label="${t.image} ${i + 1}/${n}: ${h(m.description)}" data-thumb="thumb-${i + 1}">
      <figure title="${h(t.lbZoom)}">${pic(m.url, ` alt="${h(m.description)}" loading="lazy" decoding="async"`, SZ.box)}<figcaption>${h(m.description)} · ${i + 1}/${n}</figcaption></figure>
      ${strip}
      <nav class="lb-nav">${i > 0 ? `<a class="lb-prev" href="#anh-${i}">${t.prev}</a>` : ''}
      <a class="lb-close" href="#thumb-${i + 1}">${t.close}</a>${i < n - 1 ? `<a class="lb-next" href="#anh-${i + 2}">${t.next}</a>` : ''}</nav></div>`;
  }).join('');
  return `<section id="gallery" aria-labelledby="gallery-h"><h2 id="gallery-h">${t.gallery}</h2><ul class="thumbs c${Math.min(n - 1, 9)}">${thumbs}</ul>${boxes}</section>`;
}

const normVer = v => String(v || '').trim().replace(/^v(?=\d)/i, '');
const verCaughtUp = (dlVer, pv) => {
  const cmp = compareVersion(dlVer, pv);
  return cmp !== null ? cmp >= 0 : normVer(dlVer).toLowerCase() === normVer(pv).toLowerCase();
};
// Sắp xếp nhất quán bản tải khuyến nghị (stable trước beta, cùng kênh ưu tiên Windows) dùng chung cho Hero và Launch Console.
function sortDownloads(downloads = []) {
  return [...downloads].sort((a, b) =>
    ((a.channel === 'stable' ? 0 : 1) - (b.channel === 'stable' ? 0 : 1)) ||
    ((a.os === 'windows' ? 0 : 1) - (b.os === 'windows' ? 0 : 1))
  );
}
// Cảnh báo lệch giữa bản tải hiện có và phiên bản minh họa trong ảnh: tự ẩn khi mọi tệp tải đã đạt >= phiên bản minh họa.
// Nếu bản khuyến nghị mặc định đã khớp nhưng còn OS khác cũ hơn, render ẩn sẵn (hidden) để product.js bật đúng trên OS đó.
function downloadMismatchNotice(pub, downloads, lang) {
  const pv = normVer(pub?.previewVersion);
  if (!pv || !Array.isArray(downloads) || !downloads.length) return '';
  if (downloads.every(d => verCaughtUp(d?.version, pv))) return '';
  const sorted = sortDownloads(downloads);
  const rec = sorted[0];
  const dlVer = normVer(rec?.version);
  if (!dlVer) return '';
  const recCaughtUp = verCaughtUp(dlVer, pv);
  const en = L(lang) === 'en';
  const headTpl = en ? 'You will download v{v}.' : 'Bạn sẽ tải v{v}.';
  const head = headTpl.replace('{v}', dlVer);
  const tail = pub.previewNote || (en
    ? `Screenshots on this page show v${pv}, which is not released as a download yet.`
    : `Ảnh minh họa trên trang thuộc bản v${pv}, chưa phát hành thành bản tải.`);
  return `<p class="dl-ver-note" role="note" data-dl-ver="${h(dlVer)}" data-shown-ver="${h(pv)}" data-head-tpl="${h(headTpl)}"${recCaughtUp ? ' hidden' : ''}><strong>${h(head)}</strong> ${h(tail)}</p>`;
}

function downloadsBlock(downloads, t, verNotice = '') {
  if (!downloads.length) return '';
  const sorted = sortDownloads(downloads);
  const rec = sorted[0];
  const meta = [fmtSize(rec.size), rec.date, rec.viaGithubReleases ? t.viaGh : ''].filter(Boolean).map(h).join(' · ');
  const consoleHtml = `<div class="launch-console" data-os-tpl="${h(t.osDetected('{os}'))}"><div class="lc-meta"><span class="lc-kicker">${t.launchLabel}</span><strong class="lc-title">${h(OS_LABEL[rec.os] || rec.os)} · ${h(rec.arch)} · v${h(rec.version.replace(/^v/i, ''))}${rec.channel === 'beta' ? ' ' + badge(t.beta, 'st-beta') : ''}</strong><span class="lc-label">${h(rec.label || '')}</span><span class="lc-sub"><span class="lc-details">${meta}</span>${downloads.some(d => d.sha256) ? `<span class="lc-sha-ok"${rec.sha256 ? '' : ' hidden'}>${ICON_SHIELD}${t.verifiedSha}</span>` : ''}${downloads.some(d => d.os === 'windows') ? `<span class="lc-sign-note"${rec.os === 'windows' ? '' : ' hidden'}>${h(t.signedNote)}</span>` : ''}</span></div><a class="btn dl-cta" data-ev="download_click" href="${h(rec.url)}" rel="noopener noreferrer">${ICON_DL}<span>${t.dl}</span></a></div>`;
  const rows = sorted.map(d => {
    const rMeta = [fmtSize(d.size), d.date, d.viaGithubReleases ? t.viaGh : ''].filter(Boolean).join(' · ');
    return `<tr data-os="${h(d.os)}" data-oslabel="${h(OS_LABEL[d.os] || d.os)}" data-arch="${h(d.arch)}" data-ver="v${h(d.version.replace(/^v/i, ''))}" data-ch="${h(d.channel)}" data-url="${h(d.url)}" data-lbl="${h(d.label || '')}" data-meta="${h(rMeta)}" data-sha="${d.sha256 ? '1' : ''}">
    <td data-label="${t.platform}">${h(OS_LABEL[d.os] || d.os)} · ${h(d.arch)}</td><td data-label="${t.version}"><span class="td-val"><span>${h(d.version)}</span>${d.channel === 'beta' ? ' ' + badge(t.beta, 'st-beta') : ''}</span></td>
    <td data-label="${t.size}">${h(fmtSize(d.size))}</td><td data-label="${t.date}">${h(d.date)}</td>
    <td class="dl-cell" data-label="${t.dl}"><div class="td-val">${d.label ? `<strong>${h(d.label)}</strong>` : ''}<a class="btn" data-ev="download_click" href="${h(d.url)}" rel="noopener noreferrer" aria-label="${h([t.dl, d.label, OS_LABEL[d.os] || d.os, d.arch].filter(Boolean).join(' · '))}">${t.dl}</a>${d.viaGithubReleases ? `<small class="dl-via">${t.viaGh}</small>` : ''}</div></td>
    <td data-label="SHA-256">${d.sha256 ? `<div class="sha-cell"><code class="sha">${h(d.sha256)}</code> <button type="button" class="copy-sha" data-sha="${h(d.sha256)}" data-done="${t.copiedSha}" data-sel="${t.selectedSha}" hidden>${ICON_COPY}<span aria-live="polite">${t.copySha}</span></button><br><small>${t.shaNote}</small></div>` : `<small>${t.notProvided}</small>`}</td></tr>`;
  }).join('');
  const winWithSha = sorted.find(d => d.os === 'windows' && d.sha256);
  const anyWin = winWithSha || sorted.find(d => d.os === 'windows');
  const rawWinFile = winWithSha ? String(winWithSha.url || '').split('#')[0].split('?')[0].split('/').pop() || 'setup.exe' : '';
  let winFile = rawWinFile;
  try { winFile = decodeURIComponent(rawWinFile); } catch {}
  const psEsc = winFile.replace(/'/g, "''");
  const psCmd = winWithSha && winFile ? `Get-FileHash -LiteralPath '.\\${psEsc}' -Algorithm SHA256` : '';
  const verifyGuide = anyWin ? `<details class="verify-guide"><summary>${h(t.verifyGuideSum)}</summary><ol><li>${h(t.verifyStep1)}</li><li>${h(winWithSha ? t.verifyStep2 : t.verifyStep2NoSha)}</li></ol>${psCmd ? `<div class="ps-verify-row"><code class="ps-cmd" aria-label="${h(t.verifyCmdLabel)}">${h(psCmd)}</code><button type="button" class="copy-ps-sha" data-cmd="${h(psCmd)}" data-done="${h(t.copiedPsSha)}" data-sel="${h(t.selectedSha)}" hidden>${ICON_COPY}<span aria-live="polite">${h(t.copyPsSha)}</span></button></div>` : ''}</details>` : '';
  return `<section id="tai" aria-labelledby="tai-h"><h2 id="tai-h">${t.downloads}</h2>
    ${verNotice}
    ${consoleHtml}
    <div class="table-wrap" data-options="${h(downloads.length > 1 ? t.otherDl : t.specs)}"><table><thead><tr><th scope="col">${t.platform}</th><th scope="col">${t.version}</th><th scope="col">${t.size}</th><th scope="col">${t.date}</th><th scope="col">${t.dl}</th><th scope="col">SHA-256</th></tr></thead>
    <tbody>${rows}</tbody></table></div>
    <p><small>${t.dlNote}</small></p>${downloads.some(d => d.os === 'windows') ? `<p class="smartscreen"><small>${t.smartScreen}</small></p>${verifyGuide}` : ''}</section>`;
}

// Thông số kỹ thuật: bảng ngắn từ dữ liệu đã duyệt (nền tảng, công nghệ, phiên bản, mã nguồn).
function specsBlock(p, lang = 'vi') {
  const t = T[L(lang)];
  if (!p.stack?.length) return '';
  const last = (p.changelog || []).find(c => c.version || c.date);
  const rows = [
    [t.platform, h(platformLabel(p.platform, lang)) + ' · ' + h(statusLabel(p.status, lang))],
    [t.tech, `<ul class="chips">${p.stack.map(x => `<li>${h(x)}</li>`).join('')}</ul>`],
    last ? [t.lastUpdate, [last.version && 'v' + h(last.version.replace(/^v/i, '')), last.date && `<time datetime="${h(last.date)}">${h(fmtDate(last.date, lang))}</time>`].filter(Boolean).join(' · ')] : null,
    p.source ? [t.source, `<a href="${h(p.source)}" rel="noopener noreferrer">${h(p.source.replace(/^https:\/\//, ''))}</a>`] : null
  ].filter(Boolean);
  return `<section aria-labelledby="thong-so"><h2 id="thong-so">${t.techSpecs}</h2><dl class="specs">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></section>`;
}

// Thẻ nhỏ "← Trước / Tiếp theo →" (ảnh bìa + tên). Thứ tự thuộc tính giữ nguyên để phím ←/→ và test cũ tìm được.
function pnLink(p, base, dir, lang = 'vi') {
  const href = h(link(base, lang, pPath(p.slug)));
  const attrs = dir === 'next' ? `href="${href}" rel="next" aria-keyshortcuts="ArrowRight"` : `rel="prev" aria-keyshortcuts="ArrowLeft" href="${href}"`;
  return `<a ${attrs} class="pn-${dir} tone-${h(p.tone || 'blue')}">${p.cover ? pic(p.cover, ' alt="" loading="lazy" decoding="async" width="160" height="90"', SZ.pn) : ''}<span><small>${dir === 'next' ? T[L(lang)].pnNext : T[L(lang)].pnPrev}</small><b>${h(p.name)}</b></span></a>`;
}

function caseStudyBlock(p, t) {
  const cs = p.caseStudy;
  if (!cs || (!cs.problem && !cs.solution && !cs.result)) return '';
  const cards = [
    cs.problem && ['cs-prob', t.csProblem, cs.problem],
    cs.solution && ['cs-sol', t.csSolution, cs.solution],
    cs.result && ['cs-res', t.csResult, cs.result]
  ].filter(Boolean);
  return `<section class="case-study" aria-labelledby="bai-toan"><h2 id="bai-toan">${h(t.caseStudyTitle)}</h2><div class="cs-grid">${cards.map(([cls, k, v]) => `<div class="cs-card ${cls}"><h3>${h(k)}</h3><p>${h(v)}</p></div>`).join('')}</div></section>`;
}
function qrFold(url, name, t) {
  try {
    const svg = qrSvg(url, { scale: 5, title: t.qrTitle(name) });
    return `<details class="qr-fold"><summary>${h(t.qrSummary)}</summary><div class="qr-box">${svg}<p><small>${h(t.qrCaption)}</small></p></div></details>`;
  } catch { return ''; }
}

// ---------- Trang chi tiết ----------
export function renderDetail({ pub: raw, downloads = [], related: rel = [], prev: pv = null, next: nx = null, base, author, rev, preview = false, analyticsEndpoint = null, lang = 'vi', profile = null, allItems = null }) {
  const t = T[L(lang)], loc = p => p && (preview ? localize(p, lang) : withClip(localize(p, lang), base, lang));
  downloads = downloads.map(d => ({ ...d, label: downloadLabel(d.label, L(lang), d.size) }));
  const pub = loc(raw), related = rel.map(loc), prev = loc(pv), next = loc(nx);
  const url = link(base, lang, pPath(pub.slug));
  const en = L(lang) === 'en', info = guide(pub.slug, lang);
  const lead = pub.summary;
  const example = !preview && sample(pub.slug, lang, i => {
    const m = pub.media[i];
    return m ? pic(m.url, ` alt="${h(m.description)}" loading="lazy" decoding="async"`, '(min-width:780px) 520px, 92vw') : '';
  });
  const studio = accessLabel(pub, lang) === 'Roblox Studio';
  const gallery = pub.slug === 'our-little-universe' && pub.media.length;
  const demoLab = !preview && (demos.includes(pub.slug) || pub.slug === 'celestia-lab')
    ? link(base, lang, '/labs/') + '#' + (pub.slug === 'celestia-lab' ? 'orbit-lab' : pub.slug)
    : '';
  const trySandbox = !preview && Object.hasOwn(TRYME_PRESET, pub.slug)
    ? link(base, lang, '/try/') + '?app=' + TRYME_PRESET[pub.slug]
    : '';
  const cta = primaryCta(pub, downloads) || (gallery
    ? { kind: 'sample', href: '#gallery', label: en ? 'Preview ' + gallery + ' screenshots' : 'Xem ' + gallery + ' ảnh mẫu' }
    : studio ? { kind: 'studio', href: '#bat-dau', label: en ? 'Open in Roblox Studio' : 'Cách mở bằng Roblox Studio' } : null);
  const chosenBuild = downloads.find(d => d.url === cta?.href);
  const buildInfo = chosenBuild ? [OS_LABEL[chosenBuild.os] || chosenBuild.os, chosenBuild.arch,
    fmtSize(chosenBuild.size), chosenBuild.viaGithubReleases ? t.viaGh : '',
    chosenBuild.os === 'windows' ? t.signedNote : ''].filter(Boolean).join(' · ') : '';
  const primaryLabel = cta?.kind === 'demo' && info.demo ? info.demo : cta ? ctaText(cta, lang) : '';
  // "Liên quan" không lặp lại sản phẩm đã có ở thẻ trước / tiếp theo ngay phía trên.
  const moreRelated = related.filter(p => p.slug !== next?.slug && p.slug !== prev?.slug);
  const secondary = [
    trySandbox ? `<a class="btn ghost try-sandbox" href="${h(trySandbox)}">${en ? 'Try in Windows Sandbox' : 'Thử trên Windows giả lập'}</a>` : '',
    example ? `<a class="btn ghost" href="#sample">${h(sampleLabel(pub.slug, lang))}</a>` : '',
    studio && cta?.kind !== 'studio' ? `<a class="btn ghost" href="#bat-dau">${en ? 'Open in Roblox Studio' : 'Cách mở bằng Roblox Studio'}</a>` : '',
    demoLab ? `<a class="btn ghost lab-trial" href="${h(demoLab)}">${en ? 'Try in Labs' : 'Thử trong Labs'}</a>` : '',
    pub.demo && cta?.kind !== 'demo' ? `<a class="btn ghost" data-ev="demo_click" href="${h(pub.demo)}" rel="noopener noreferrer">${t.tryIt}</a>` : '',
    pub.video && cta?.kind !== 'video' ? `<a class="btn ghost" href="#video">${t.watch}</a>` : '',
    downloads.length && cta?.kind !== 'download' ? `<a class="btn ghost" href="#tai">${t.otherDl}</a>` : (downloads.length > 1 ? `<a class="btn ghost" href="#tai">${new Set(downloads.map(d => d.os)).size > 1 ? t.otherOs : t.otherDl}</a>` : ''),
    pub.source ? `<a class="btn ghost" data-ev="source_click" href="${h(pub.source)}" rel="noopener noreferrer">${t.source}</a>` : ''
  ].join('');
  const oses = [...new Set(downloads.map(d => OS_LABEL[d.os] || d.os))];
  // JSON-LD chỉ dữ liệu thật: không rating, không số người dùng.
  const jsonLd = { '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: pub.name, description: pub.summary, url, inLanguage: L(lang),
    applicationCategory: pub.platform === 'game' ? 'GameApplication' : 'Application',
    ...(oses.length ? { operatingSystem: oses.join(', ') } : pub.platform === 'web' ? { operatingSystem: 'Web' } : {}),
    ...(author ? { author: { '@type': 'Person', name: author } } : {}),
    ...(pub.cover ? { image: pub.cover } : {}) };
  // Breadcrumb: Trang chủ / <Nền tảng> / <Tên> — cùng dữ liệu cho nav hiển thị và JSON-LD BreadcrumbList.
  const crumbs = [[t.crumbHome, link(base, lang, '/')], [platformLabel(pub.platform, lang), link(base, lang, `/c/${pub.platform}/`)], [pub.name, url]];
  const crumbNav = `<nav class="crumb" aria-label="${t.crumb}"><ol>${crumbs.map(([n, u], i) => `<li>${i < 2 ? `<a href="${h(u)}">${h(n)}</a>` : `<span aria-current="page">${h(n)}</span>`}</li>`).join('')}</ol></nav>`;
  const crumbLd = { '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: crumbs.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) };
  const steps = pub.gettingStarted;
  const story = !preview && [...demos, 'draw-weld-cart-survival', 'celestia-lab', 'eclipse-ascension'].includes(pub.slug);
  const issueUrl = !preview ? githubIssueUrl(pub.source, pub.slug) : '';
  const intro = pub.body.split(/\n\s*\n/).map(s => s.trim()).filter(s => s && s !== pub.summary && !pub.features.includes(s));
  // Mục lục dính: chỉ các mục thật sự có trên trang; ít hơn 3 mục thì không cần.
  const tocItems = [
    example && ['sample', en ? 'Try it' : 'Thử ngay'], pub.video && ['video', 'Video'], pub.media.length && ['gallery', t.tocImages], pub.gettingStarted.length && ['bat-dau', t.start], downloads.length && ['tai', t.downloads],
    pub.features.length && ['loi-ich', t.highlights], ['gioi-thieu', en ? 'Details' : 'Chi tiết'],
    pub.caseStudy && (pub.caseStudy.problem || pub.caseStudy.solution || pub.caseStudy.result) && ['bai-toan', en ? 'Case study' : 'Bài toán'],
    pub.faq.length && ['faq', t.faqShort]
  ].filter(Boolean);
  const toc = tocItems.length >= 3 ? `<nav class="toc" aria-label="${t.onPage}"><div class="toc-frame"><ul>${tocItems.map(([id, label]) => `<li><a href="#${id}">${label}</a></li>`).join('')}</ul></div></nav>` : '';
  const verNotice = downloadMismatchNotice(pub, downloads, lang);
  // Nút chính dính đáy màn hình trên điện thoại (cùng link, cùng sự kiện đo với nút ở hero).
  const dock = cta ? `<div class="dock"><a class="btn primary"${CTA_EVENT[cta.kind] ? ` data-ev="${CTA_EVENT[cta.kind]}"` : ''} href="${h(cta.href)}"${cta.kind === 'video' ? '' : ' rel="noopener noreferrer"'}>${h(primaryLabel)}</a></div>` : '';
  const body = `<article class="product">
  ${crumbNav}
  ${pub.cover ? `<div class="backdrop" aria-hidden="true">${pic(pub.cover, ' alt="" loading="lazy" decoding="async" width="1600" height="900"', SZ.hero)}</div>` : ''}
  <header class="p-hero">
    ${pub.cover ? pic(pub.cover, ` class="cover" alt="${h(t.coverOf(pub.name))}" fetchpriority="high" width="1600" height="900"`, SZ.hero) : ''}
    <p>${badge(accessLabel(pub, lang))} ${badge(statusLabel(pub.status, lang), 'st-' + pub.status)}${!gallery && !studio && pub.category && pub.category.toLowerCase() !== platformLabel(pub.platform, lang).toLowerCase() ? ' ' + badge(pub.category, 'cat') : ''}</p>
    <h1>${h(pub.name)}</h1>
    <p class="lead">${h(lead)}</p>
    ${info.hint ? `<p class="product-hint">${h(info.hint)}</p>` : ''}
    ${buildInfo ? `<p class="build-info device-note">${h(buildInfo)}</p>` : ''}
    ${verNotice}
    ${cta || secondary ? `<div class="actions">${cta ? `<a class="btn primary"${CTA_EVENT[cta.kind] ? ` data-ev="${CTA_EVENT[cta.kind]}"` : ''} href="${h(cta.href)}"${cta.kind === 'video' ? '' : ' rel="noopener noreferrer"'}>${h(primaryLabel)}</a>` : ''}${secondary}</div>` : ''}
  </header>
  ${toc}
  ${example ? `<section class="product-sample" aria-labelledby="sample"><h2 id="sample">${gallery ? (en ? 'A letter for another day' : 'Lá thư hẹn ngày mở') : (en ? 'Try it here' : 'Thử ngay trên trang')}</h2>
    <p class="device-note">${en ? 'Illustrative example. Changes stay on this page.' : 'Dữ liệu minh họa. Thao tác chỉ có hiệu lực trên trang này.'}</p>${example}${pub.slug === 'linh-lam-english' && pub.demo ? `<a class="btn ghost lesson-link" href="${h(pub.demo)}" data-ev="demo_click" rel="noopener noreferrer">${h(info.demo || t.tryIt)} →</a>` : ''}</section>` : ''}
  ${videoBlock(pub, t)}
  ${galleryBlock(pub, t)}
  ${steps.length ? folded('bat-dau', t.getStarted, `<ol>${steps.map(s => `<li>${h(s)}</li>`).join('')}</ol>`) : ''}
  ${pub.requirements.length ? folded('yeu-cau', t.reqs, `<ul>${pub.requirements.map(x => `<li>${h(x)}</li>`).join('')}</ul>`) : ''}
  ${pub.limits.length ? `<section aria-labelledby="gioi-han"><h2 id="gioi-han">${t.limits}</h2><ul>${pub.limits.map(s => `<li>${h(s)}</li>`).join('')}</ul></section>` : ''}
  ${downloadsBlock(downloads, t, verNotice)}
  ${pub.features.length ? `<section aria-labelledby="loi-ich"><h2 id="loi-ich">${t.highlights}</h2><ul class="features">${pub.features.map(f => `<li>${h(f)}</li>`).join('')}</ul></section>` : ''}
  ${folded('gioi-thieu', t.intro, intro.length ? intro.map(s => `<p>${h(s)}</p>`).join('') : `<p>${h(pub.summary)}</p>`)}
  ${caseStudyBlock(pub, t)}
  ${story ? `<p class="story-link"><a href="${h(link(base, lang, '/devlog/'))}#${h(pub.slug)}">${en ? 'Behind the design of' : 'Hậu trường thiết kế'} ${h(pub.name)} →</a></p>` : ''}
  ${specsBlock(pub, lang)}
  ${pub.faq.length ? `<section aria-labelledby="faq"><h2 id="faq">${t.faq}</h2>${pub.faq.map(f => `<details><summary>${h(f.q)}</summary><p>${h(f.a)}</p></details>`).join('')}</section>` : ''}
  ${pub.changelog.length ? folded('thay-doi', t.changelog, `<ul>${releases(pub).map((c, i) => `<li id="release-${i}">${c.version ? `<strong>${h(c.version)}</strong>` : ''}${c.version && c.date ? ' · ' : ''}${c.date ? `<time datetime="${h(c.date)}">${h(fmtDate(c.date, lang))}</time>` : ''} — ${h(c.notes)}</li>`).join('')}</ul>`) : ''}
  ${!preview ? `<div class="product-tools"><a href="${h(url)}feed.xml">${L(lang) === 'en' ? 'Follow via RSS' : 'Theo dõi qua RSS'}</a><a href="${h(link(base, lang, '/changelog/'))}#vote">${L(lang) === 'en' ? 'Feedback' : 'Góp ý'}</a>${issueUrl ? `<a class="issue-link" href="${h(issueUrl)}" rel="noopener noreferrer">${L(lang) === 'en' ? 'Report an issue (GitHub)' : 'Báo lỗi / Góp ý (GitHub)'}</a>` : ''}</div>` : ''}
  <section aria-labelledby="chia-se"><h2 id="chia-se">${t.share}</h2>
    <div class="share-row"><label for="share-url">${t.link}</label><input id="share-url" class="share-url" readonly value="${h(url)}"><button type="button" class="share-btn" data-ev="share" data-url="${h(url)}" data-title="${h(pub.name)}" data-done="${t.copied}" data-sel="${t.selected}" aria-live="polite" hidden>${t.shareBtn}</button></div>
    ${!preview ? qrFold(url, pub.name, t) : ''}</section>
  ${rev && !preview && /^\d{4}-\d{2}-\d{2}/.test(String(rev.approved_at || '')) ? `<p class="rev"><small>${t.updated} ${h(fmtDate(String(rev.approved_at).slice(0, 10), lang))}</small></p>` : ''}
  ${dock}
  </article>
  ${next ? `<nav class="pn" aria-label="${t.pnNav}">${prev && prev.slug !== next.slug ? pnLink(prev, base, 'prev', lang) : ''}${pnLink(next, base, 'next', lang)}</nav>` : ''}
  ${moreRelated.length ? `<section aria-labelledby="lien-quan"><h2 id="lien-quan">${t.related}</h2><ul class="grid${moreRelated.length === 1 ? ' one' : moreRelated.length === 2 ? ' c2' : ''}">${moreRelated.map(p => card(p, base, '', '', '', lang, relatedReason(pub, p, lang))).join('')}</ul></section>${quickDialog(t)}` : ''}`;
  return shell({ title: `${pub.name} · ${L(lang) === 'en' ? 'Overview' : 'Giới thiệu'} · ${author || 'DevOrbit'}`, desc: pub.summary, path: pPath(pub.slug), base, image: pub.cover || (!preview ? shareImage(base, 'home') : ''), jsonLd: [jsonLd, crumbLd], body, preview,
    analytics: analyticsEndpoint ? { endpoint: analyticsEndpoint, slug: pub.slug } : null, tone: pub.tone || 'blue', author, lang, profile, searchItems: allItems, sampleSlug: example ? pub.slug : '' });
}

function missingPage(base, lang) {
  const t = T[L(lang)];
  return `<section class="hero" data-missing>${ORBITS}<p class="eyebrow">${t.lost}</p><h1 class="glow-title">404</h1><p>${t.gone}</p><p><a class="btn" href="${h(link(base, lang, '/'))}">${t.home}</a> <a class="btn ghost" href="${h(link(base, lang, '/'))}#danh-muc">${t.catalog}</a> <a class="btn ghost" href="${h(link(base, lang, '/labs/'))}">Labs</a></p></section>`;
}

export function render404(base, lang = 'vi') {
  const t = T[L(lang)];
  return shell({ title: t.notFound + ' · DevOrbit', desc: t.gone, path: '/', base, robots: 'noindex', lang, alt: false, canon: false, showCredits: false,
    body: missingPage(base, lang) });
}

// Trang /uses/ (và /en/uses/): tổng hợp công nghệ thật từ sản phẩm đã duyệt + nhật ký gần đây + mục `uses` tùy chọn trong site-profile.
function proofLinks(items, base, lang) {
  const en = L(lang) === 'en';
  const links = [...demos, 'draw-weld-cart-survival', 'celestia-lab', 'eclipse-ascension'].filter(id => items.some(p => p.slug === id)).map(id => {
    const name = items.find(p => p.slug === id).name;
    const topic = {
      piewheel: en ? 'Gesture or keyboard?' : 'Cử chỉ hay bàn phím?',
      studyos: en ? 'Reviewing offline' : 'Ôn bài khi mất mạng',
      'happy-meal': en ? 'A meal within budget' : 'Chọn món theo túi tiền',
      'draw-weld-cart-survival': en ? 'From a 2D sketch to a 3D cart' : 'Từ bản vẽ 2D đến xe 3D',
      'celestia-lab': en ? 'Reversing gravity-driven orbits' : 'Tua ngược quỹ đạo bằng lực hấp dẫn thật',
      'eclipse-ascension': en ? 'Readable parry windows' : 'Khung chặn đòn rõ ràng thay vì đoán mò'
    };
    return `<li><a href="${h(link(base, lang, '/devlog/'))}#${id}"><strong>${h(name)}</strong> · ${topic[id]} →</a></li>`;
  });
  return links.length ? `<section class="about" id="proof"><h2>${en ? 'Design decisions' : 'Những quyết định khi làm sản phẩm'}</h2><ul class="proof-links">${links.join('')}</ul></section>` : '';
}

export function renderUses({ items: raw, author, base, profile = null, lang = 'vi' }) {
  const t = T[L(lang)], items = catalogOrder(raw.map(p => localize(p, lang)));
  const url = link(base, lang, '/uses/');
  const crumbs = [[t.crumbHome, link(base, lang, '/')], [t.usesNav, url]];
  const crumbNav = `<nav class="crumb" aria-label="${t.crumb}"><ol>${crumbs.map(([n, u], i) => `<li>${i < 1 ? `<a href="${h(u)}">${h(n)}</a>` : `<span aria-current="page">${h(n)}</span>`}</li>`).join('')}</ol></nav>`;
  const crumbLd = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) };
  const about = (L(lang) === 'en' && profile?.en?.about?.length ? profile.en.about : profile?.about) || [];
  const customUses = (L(lang) === 'en' && profile?.en?.uses?.length ? profile.en.uses : profile?.uses) || [];
  const groups = techGroups(items);
  const recent = devLogRows(items, 2);
  const toolsHtml = customUses.length ? `<section aria-labelledby="uses-tools"><h2 id="uses-tools">${t.usesTools}</h2><div class="uses-grid">${customUses.map(g =>
    `<div class="uses-card"><h3>${h(g.group)}</h3><ul>${g.items.map(it => `<li><strong>${h(it.name)}</strong>${it.note ? `<span>${h(it.note)}</span>` : ''}</li>`).join('')}</ul></div>`).join('')}</div></section>` : '';
  const stackHtml = groups.length ? `<section class="about" aria-labelledby="uses-stack"><h2 id="uses-stack">${t.techUsed}</h2><div class="tech">${groups.map(([g, l]) =>
    `<div><h3>${h(g === 'Ứng dụng máy tính' ? t.desktop : g)}</h3><ul class="chips">${l.map(([name, n]) =>
      `<li><a class="chip-link" href="${h(link(base, lang, '/'))}?q=${encodeURIComponent(name)}#danh-muc">${h(name)} <span class="n">${t.projects(n)}</span></a></li>`).join('')}</ul></div>`).join('')}</div></section>` : '';
  const renderUpdate = ({ p, c }) =>
    `<li class="tone-${h(p.tone || 'blue')}"><time datetime="${h(c.date)}">${h(fmtDate(c.date, lang))}</time><div class="uses-now-body"><a href="${h(link(base, lang, pPath(p.slug)))}#thay-doi">${h(p.name)}</a>${c.version ? ` <span class="ver-pill">v${h(c.version.replace(/^v/i, ''))}</span>` : ''}<p>${h(clip(c.notes, 100))}</p></div></li>`;
  const nowHtml = recent.length ? `<section aria-labelledby="uses-now"><h2 id="uses-now">${t.usesNow}</h2><ul class="uses-now">${recent.map(renderUpdate).join('')}</ul></section>` : '';
  const proof = proofLinks(items, base, lang);
  const background = bio(about);
  const cv = SHOW_CV ? resume({ items, author, lang, profile, renderUpdate, url: tail => link(base, lang, '/' + tail), background }) : '';
  const body = `<article class="uses-page">${crumbNav}
    <header class="uses-head sky-head">${scene('chart')}<p class="eyebrow">DevOrbit</p><h1 class="glow-title">${h(author || t.usesNav)}</h1>
    <p class="lead">${h((L(lang) === 'en' && profile?.en?.tagline) || profile?.tagline || t.usesDesc)}</p>
    ${contactList(profile?.contacts, lang)}
    <div class="uses-actions">${cv ? `<a class="btn primary" href="#cv">${L(lang) === 'en' ? 'View CV' : 'Xem CV'}</a>` : ''}
    ${proof ? `<a class="btn ghost" href="#proof">${L(lang) === 'en' ? 'See design decisions' : 'Xem cách mình làm sản phẩm'} ↓</a>` : ''}</div></header>
    ${proof}${cv || (background ? `<section class="about" aria-labelledby="uses-bio"><h2 id="uses-bio">${L(lang) === 'en' ? 'Background' : 'Học vấn và kinh nghiệm'}</h2>${background}</section>` : '')}
    ${toolsHtml}${stackHtml}${nowHtml}</article>`;
  return shell({ title: `${t.usesNav} · ${author || 'DevOrbit'}`, desc: t.usesDesc, path: '/uses/', base, image: shareImage(base, 'uses'), jsonLd: crumbLd, body, author, lang, profile, searchItems: raw });
}

// Trang /changelog/ (và /en/changelog/): dòng thời gian đầy đủ mọi bản cập nhật của tất cả sản phẩm đã duyệt, nhóm theo tháng/năm.
// Chỉ dùng trạng thái và mốc cập nhật đã công khai, không đọc milestone nội bộ.
function roadmap(items, base, lang, profile) {
  if (!items.length) return '';
  const t = T[L(lang)], stages = ['in-development', 'beta', 'released'];
  return `<section aria-labelledby="roadmap"><h2 id="roadmap">${t.roadmap}</h2>${plans(items, tail => link(base, lang, '/' + tail), lang, profile)}<div class="road-board">${stages.map((stage, i) => {
    const group = items.filter(p => p.status === stage).sort((a, b) => latestLogDate(b).localeCompare(latestLogDate(a)));
    if (!group.length) return '';
    const rows = group.map(p => {
      const date = latestLogDate(p);
      return `<li><a href="${h(link(base, lang, pPath(p.slug)))}">${h(p.name)}</a><small>${h(platformLabel(p.platform, lang))}${date ? ` · <time datetime="${h(date)}">${h(fmtDate(date, lang))}</time>` : ''}</small></li>`;
    }).join('');
    return `<section><h3>${badge(statusLabel(stage, lang), 'st-' + stage)} <small>${group.length}</small></h3>
      ${rows ? `<ul>${rows}</ul>` : `<p>${t.noStage}</p>`}
      ${group.length && stages[i + 1] ? `<small>${t.nextStage} → ${statusLabel(stages[i + 1], lang)}</small>` : ''}</section>`;
  }).join('')}</div></section>`;
}

export function renderDiscovery({ page, items: raw, author, base, profile, lang = 'vi' }) {
  const en = L(lang) === 'en', labs = page === 'labs';
  const title = labs ? 'DevOrbit Labs' : (en ? 'Behind DevOrbit' : 'Chuyện hậu trường');
  const desc = labs ? (en ? 'Explore hands-on demos without installing anything.' : 'Thử các ý tưởng ngay trong trình duyệt, không cần cài đặt.')
    : (en ? 'Design decisions and milestones from my projects.' : 'Những lựa chọn thiết kế và dấu mốc trong các dự án của mình.');
  const path = '/' + page + '/', url = tail => link(base, lang, '/' + tail);
  const items = raw.map(p => localize(p, lang));
  const body = `<article class="discovery-page"><header class="sky-head">${scene(labs ? 'signal' : 'orbit')}<p class="eyebrow">${labs ? (en ? 'Hands-on demos' : 'Thử trực tiếp') : 'Devlog'}</p><h1 class="glow-title">${title}</h1><p class="lead">${desc}</p></header>
    ${labs ? playground(items, url, lang) : journal(items, url, lang, author, base, (cover, description = '') => pic(cover, ` alt="${h(description)}" loading="lazy" decoding="async"`, 'auto, (min-width:800px) 480px, 92vw'))}</article>`;
  return shell({ title: labs ? title + (en ? ' · Interactive demos' : ' · Dùng thử trực tuyến') : title, desc, path, body, base, lang, author, profile, searchItems: raw, image: shareImage(base, page),
    jsonLd: { '@context': 'https://schema.org', '@type': labs ? 'CollectionPage' : 'Blog', name: title, url: link(base, lang, path) } });
}

export function renderTryMe({ items: raw = [], downloadsMap = {}, author, base, profile = null, lang = 'vi' }) {
  const en = L(lang) === 'en', t = T[L(lang)];
  const items = raw.map(p => localize(p, lang));
  const bySlug = slug => items.find(p => p.slug === slug);
  const hasStableOrAnyDl = slug => sortDownloads(downloadsMap[slug] || []).length > 0;
  const verOf = p => (p?.changelog || []).find(c => c.version)?.version || '';
  const pw = bySlug('piewheel');
  const di = bySlug('dynamic-island-windows');
  const dp = bySlug('desktop-pet');
  const pwPage = pw ? link(base, lang, pPath(pw.slug)) : '';
  const diPage = di ? link(base, lang, pPath(di.slug)) : '';
  const dpPage = dp ? link(base, lang, pPath(dp.slug)) : '';
  const cfg = {
    piewheel: {
      name: pw?.name || 'PieWheel',
      version: verOf(pw),
      pageUrl: pwPage,
      downloadUrl: pwPage && hasStableOrAnyDl('piewheel') ? pwPage + '#tai' : '',
      repoUrl: pw?.source || 'https://github.com/thanhlampro1012/PieWheel-Windows',
      note: en ? 'Native Rust radial menu for Windows 10/11 & macOS.' : 'Menu tròn Rust siêu nhẹ cho Windows 10/11 và macOS.'
    },
    'dynamic-island': {
      name: di?.name || 'Dynamic Island Windows',
      version: verOf(di),
      pageUrl: diPage,
      downloadUrl: diPage && hasStableOrAnyDl('dynamic-island-windows') ? diPage + '#tai' : '',
      repoUrl: di?.source || 'https://github.com/thanhlampro1012/Dynamic-Island-Windows',
      note: en ? 'Pure-Rust Liquid Glass notification hub & Kensaku doc search synced with PieWheel.' : 'Trung tâm thông báo Kính lỏng Pure-Rust & tìm tài liệu Kensaku đồng bộ PieWheel.'
    },
    'desktop-pet': {
      name: dp?.name || 'Desktop Pet',
      version: verOf(dp),
      pageUrl: dpPage,
      downloadUrl: dpPage && hasStableOrAnyDl('desktop-pet') ? dpPage + '#tai' : '',
      repoUrl: dp?.source || '',
      note: en ? 'Taskbar pixel companion, focus timer & mini room.' : 'Bạn nhỏ pixel trên taskbar, đồng hồ tập trung và phòng nhỏ.'
    }
  };
  const title = en ? 'TRYME · Try Windows Apps Live in Browser' : 'TRYME · Trải nghiệm phần mềm Windows trước khi tải';
  const desc = en
    ? 'Test PieWheel, Dynamic Island, and Desktop Pet together on a simulated Windows 11 desktop — zero install, zero SmartScreen.'
    : 'Thử trực tiếp PieWheel, Dynamic Island và Desktop Pet trên màn hình Windows 11 giả lập — không cần tải hay cài đặt.';
  const path = '/try/';
  const url = link(base, lang, path);
  const crumbs = [[t.crumbHome, link(base, lang, '/')], ['Labs', link(base, lang, '/labs/')], ['TRYME', url]];
  const crumbNav = `<nav class="crumb" aria-label="${t.crumb}"><ol>${crumbs.map(([n, u], i) => `<li>${i < 2 ? `<a href="${h(u)}">${h(n)}</a>` : `<span aria-current="page">${h(n)}</span>`}</li>`).join('')}</ol></nav>`;
  const crumbLd = { '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: crumbs.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) };
  const atlasUrl = assetUrl(base, 'assets/tryme/pet-atlas.png');
  const body = `<article class="try-page">${crumbNav}
    <header class="sky-head">${scene('orbit')}<p class="eyebrow">TRYME · ${en ? 'Interactive Desktop Sandbox' : 'Phòng thử Windows giả lập'}</p>
      <h1 class="glow-title">${en ? 'Try Windows apps before downloading' : 'Trải nghiệm phần mềm trước khi tải về'}</h1>
      <p class="lead">${desc}</p>
      <div class="try-back">
        <a class="btn ghost" href="${h(link(base, lang, '/labs/'))}">← ${en ? 'All DevOrbit Labs' : 'Xem thêm DevOrbit Labs'}</a>
        ${items.some(p => p.platform === 'windows') ? `<a class="btn ghost" href="${h(link(base, lang, '/c/windows/'))}">${en ? 'All Windows apps' : 'Tất cả ứng dụng Windows'}</a>` : ''}
      </div>
    </header>
    <script type="application/json" id="tryme-config">${JSON.stringify(cfg).replace(/</g, '\\u003c').replace(/>/g, '\\u003e')}</script>
    <tryme-stage preset="suite" lang="${L(lang)}" atlas-url="${h(atlasUrl)}" config-id="tryme-config" sync-url></tryme-stage>
    <noscript><p class="try-noscript">${en ? 'Enable JavaScript to launch the interactive Windows desktop sandbox.' : 'Hãy bật JavaScript để mở phòng thử Windows giả lập TRYME.'}</p></noscript>
  </article>`;
  return shell({ title: `${title} · ${author || 'DevOrbit'}`, desc, path, body, base, lang, author, profile, searchItems: raw, image: shareImage(base, 'labs'), jsonLd: crumbLd });
}

function releaseAction(p, base, lang) {
  const en = L(lang) === 'en';
  if (demos.includes(p.slug)) {
    const labels = {
      piewheel: en ? 'Drag to change case' : 'Kéo để đổi chữ hoa',
      studyos: en ? 'Review five words' : 'Ôn thử 5 từ',
      'happy-meal': en ? 'Pick a meal on a budget' : 'Quay chọn món theo ngân sách'
    };
    return { href: link(base, lang, '/labs/') + '#' + p.slug, label: labels[p.slug], external: false };
  }
  const label = p.slug === 'voice-studio'
    ? (en ? 'Compare the original and the echo' : 'Nghe thử bản gốc và bản có tiếng vọng')
    : sampleLabel(p.slug, lang);
  const href = link(base, lang, pPath(p.slug));
  if (label) return { href: href + '#sample', label, external: false };
  if (p.demo) return { href: p.demo, label: guide(p.slug, lang).demo || T[L(lang)].tryIt, external: true };
  return { href, label: '', external: false };
}

function releasePitch(p, entry, lang) {
  const en = L(lang) === 'en';
  const pitch = {
    'motion-control-studio': en ? 'Try controlling your computer with a hand gesture.' : 'Thử một cử chỉ tay để điều khiển máy tính.',
    'draw-weld-cart-survival': en ? 'Sketch a cart, build it and drive it through five landscapes.' : 'Vẽ một chiếc xe, lắp bánh rồi lái qua năm vùng địa hình.',
    'night-bus-express': en ? 'Take the wheel and get your team through a snowy mountain pass.' : 'Cầm lái và đưa đồng đội vượt đèo giữa bão tuyết.'
  };
  return Object.hasOwn(pitch, p.slug) ? pitch[p.slug] : clip(entry.notes, 110);
}

function pickNewsfeed(pool, max = 3) {
  if (pool.length <= max) return pool;
  const picked = [], used = new Set(), dates = [...new Set(pool.map(e => e.date))];
  for (const date of dates) {
    const same = pool.filter(e => e.date === date), seenPf = new Set();
    // Ưu tiên đa dạng nền tảng trong cùng một ngày cập nhật trước, rồi mới lấy tiếp cùng ngày.
    for (const e of same) {
      if (picked.length >= max) break;
      if (!seenPf.has(e.p.platform)) { seenPf.add(e.p.platform); picked.push(e); used.add(e.p.slug); }
    }
    for (const e of same) {
      if (picked.length >= max) break;
      if (!used.has(e.p.slug)) { picked.push(e); used.add(e.p.slug); }
    }
    if (picked.length >= max) break;
  }
  return picked;
}

export function renderChangelog({ items: raw, author, base, profile = null, lang = 'vi' }) {
  const t = T[L(lang)], items = catalogOrder(raw.map(p => localize(p, lang)));
  const url = link(base, lang, '/changelog/');
  const crumbs = [[t.crumbHome, link(base, lang, '/')], [t.changelogNav, url]];
  const crumbNav = `<nav class="crumb" aria-label="${t.crumb}"><ol>${crumbs.map(([n, u], i) => `<li>${i < 1 ? `<a href="${h(u)}">${h(n)}</a>` : `<span aria-current="page">${h(n)}</span>`}</li>`).join('')}</ol></nav>`;
  const crumbLd = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) };
  const entries = [];
  for (const p of items) {
    for (const [i, c] of releases(p).entries()) {
      if (!c.date && !c.version) continue;
      entries.push({ p, c, i, date: c.date || '' });
    }
  }
  entries.sort((a, b) => b.date.localeCompare(a.date) || a.p.name.localeCompare(b.p.name, 'vi'));
  const monthLabel = ym => {
    if (!ym || !/^\d{4}-\d{2}$/.test(ym)) return L(lang) === 'en' ? 'Undated' : 'Khác';
    const [y, m] = ym.split('-');
    return L(lang) === 'en' ? `${MONTHS[Number(m) - 1]} ${y}` : `Tháng ${Number(m)}, ${y}`;
  };
  const groups = new Map();
  for (const e of entries) {
    const ym = e.date ? e.date.slice(0, 7) : '';
    if (!groups.has(ym)) groups.set(ym, []);
    groups.get(ym).push(e);
  }
  const platforms = [...new Set(entries.map(e => e.p.platform))];
  const prods = [...new Map(entries.map(e => [e.p.slug, e.p.name]))];
  const filterBar = entries.length >= 2 ? `<div class="cl-tools" hidden>
    ${entries.some(e => e.c.version) ? `<label class="release-filter"><input type="checkbox" id="cl-versions"> ${t.versions}</label>` : ''}
    ${platforms.length >= 2 ? `<div class="status-pills" role="group" aria-label="${h(t.filterBy)}">${[['', t.all], ...platforms.map(k => [k, platformLabel(k, lang)])].map(([k, lb]) =>
      `<button type="button" class="st-pill" data-pf="${h(k)}" aria-pressed="${k === '' ? 'true' : 'false'}">${h(lb)}</button>`).join('')}</div>` : ''}
    ${prods.length >= 2 ? `<label class="sort-wrap"><span>${h(t.changelogFilter)}</span><select id="cl-prod" aria-label="${h(t.changelogFilter)}"><option value="">${h(t.changelogAllProd)}</option>${prods.map(([slug, name]) => `<option value="${h(slug)}">${h(name)}</option>`).join('')}</select></label>` : ''}
  </div>` : '';
  const feedPool = [];
  for (const entry of entries) {
    if (!feedPool.some(e => e.p.slug === entry.p.slug)) feedPool.push(entry);
  }
  const feedPicks = pickNewsfeed(feedPool, 3);
  const renderFeedCard = ({ p, c, i }, cardIdx) => {
    const prodHref = link(base, lang, pPath(p.slug));
    const releaseHref = prodHref + '#release-' + i;
    const action = releaseAction(p, base, lang);
    const ver = c.version ? 'v' + c.version.replace(/^v/i, '') : '';
    const feats = (p.features || []).slice(0, 3);
    const imgAttrs = cardIdx === 0
      ? ' alt="" loading="eager" fetchpriority="high" decoding="async" width="480" height="270"'
      : ' alt="" loading="lazy" decoding="async" width="480" height="270"';
    const media = p.cover
      ? pic(p.cover, imgAttrs, '(min-width:900px) 340px, 92vw')
      : `<div class="cover-text" aria-hidden="true">${h(p.name.slice(0, 1))}</div>`;
    return `<article class="nf-card tone-${h(p.tone || 'blue')}" data-slug="${h(p.slug)}" data-date="${h(c.date || '')}">
      <div class="nf-media">${media}</div>
      <div class="nf-body">
        <p class="nf-meta">${c.date ? `<time class="nf-time" datetime="${h(c.date)}">${h(fmtDate(c.date, lang))}</time>` : ''}${ver ? ` <span class="ver-pill">${h(ver)}</span>` : ''} ${badge(platformLabel(p.platform, lang))}</p>
        <h3 class="nf-title"><a href="${h(releaseHref)}">${h(p.name)}</a></h3>
        <p class="nf-note">${h(clip(c.notes || releasePitch(p, c, lang), 240))}</p>
        ${feats.length ? `<div class="nf-feats"><p class="nf-feats-label">${h(t.newsFeatures)}</p><ul>${feats.map(f => `<li>${h(f)}</li>`).join('')}</ul></div>` : ''}
        <div class="nf-actions"><a class="nf-link" href="${h(prodHref)}">${h(t.viewDetails)} →</a>${action.label ? `<a class="nf-try" href="${h(action.href)}"${action.external ? ' rel="noopener noreferrer"' : ''}>${h(action.label)} →</a>` : ''}</div>
      </div></article>`;
  };
  const feedData = feedPool.map(({ p, c, i }) => {
    const prodHref = link(base, lang, pPath(p.slug));
    const action = releaseAction(p, base, lang);
    return {
      slug: p.slug, name: p.name, tone: p.tone || 'blue', pf: p.platform, pfLabel: platformLabel(p.platform, lang),
      ver: c.version ? 'v' + c.version.replace(/^v/i, '') : '', date: c.date || '', dateLabel: c.date ? fmtDate(c.date, lang) : '',
      notes: clip(c.notes || releasePitch(p, c, lang), 240), features: (p.features || []).slice(0, 3),
      releaseHref: prodHref + '#release-' + i, prodHref, tryHref: action.label ? action.href : '', tryLabel: action.label || '', tryExt: !!action.external,
      thumb: p.cover ? previewCover(p.cover, 480) : ''
    };
  });
  const newsfeedHtml = feedPicks.length ? `<section class="newsfeed" aria-labelledby="newsfeed-title" data-k-today="${h(t.newsKickerToday)}" data-k-week="${h(t.newsKickerWeek)}" data-k-recent="${h(t.newsKickerRecent)}" data-t-today="${h(t.newsTodayTitle)}" data-t-week="${h(t.newsWeekTitle)}" data-t-recent="${h(t.newsRecentTitle)}" data-feat-label="${h(t.newsFeatures)}" data-details="${h(t.viewDetails)}" data-empty-today="${h(t.newsEmptyToday)}" data-empty-week="${h(t.newsEmptyWeek)}" data-sw-week="${h(t.newsSwitchWeek)}" data-sw-recent="${h(t.newsSwitchRecent)}">
    <div class="nf-head">
      <div class="nf-title-wrap">
        <p class="nf-kicker"><span class="nf-dot" aria-hidden="true"></span><span class="nf-kicker-text">${h(t.newsKickerRecent)}</span></p>
        <h2 id="newsfeed-title">${h(t.newsRecentTitle)}</h2>
        <p class="nf-lead">${h(t.newsLead)}</p>
      </div>
      <div class="nf-scopes" role="group" aria-label="${h(t.newsScopeLabel)}" hidden>
        <button type="button" class="st-pill" data-nf-scope="today" aria-pressed="false">${h(t.newsToday)}</button>
        <button type="button" class="st-pill" data-nf-scope="week" aria-pressed="false">${h(t.newsWeek)}</button>
        <button type="button" class="st-pill" data-nf-scope="recent" aria-pressed="true">${h(t.newsRecent)}</button>
      </div>
    </div>
    <p class="nf-status sr-only" role="status" aria-atomic="true"></p>
    <div class="nf-grid">${feedPicks.map(renderFeedCard).join('')}</div>
    <div class="nf-foot" hidden><button type="button" class="st-pill nf-more" hidden></button><a href="#timeline">${h(t.newsAllTimeline)}</a></div>
    <script type="application/json" id="cl-newsfeed-data">${JSON.stringify(feedData).replace(/</g, '\\u003c').replace(/>/g, '\\u003e')}</script>
  </section>` : '';
  const monthNav = [...groups.keys()].map(ym => `<a href="#month-${h(ym)}">${h(monthLabel(ym))}</a>`).join(' ');
  const groupsHtml = [...groups].map(([ym, list], i) => `<details id="month-${h(ym)}" class="cl-group"${i ? '' : ' open'}><summary class="cl-month">${h(monthLabel(ym))}</summary><ol class="cl-list">${list.map(({ p, c, i }) => {
    const href = link(base, lang, pPath(p.slug)) + '#release-' + i;
    const action = releaseAction(p, base, lang);
    const ver = c.version ? 'v' + c.version.replace(/^v/i, '') : '';
    const thumb = p.cover ? `<span class="log-mini" aria-hidden="true">${pic(p.cover, ' alt="" loading="lazy" decoding="async" width="96" height="54"', '96px')}</span>` : `<span class="log-mini log-mini-ch" aria-hidden="true">${h(p.name.slice(0, 1))}</span>`;
    return `<li class="cl-item tone-${h(p.tone || 'blue')}" data-pf="${h(p.platform)}" data-slug="${h(p.slug)}"${ver ? ' data-versioned' : ''}>${thumb}<div class="cl-body"><p class="cl-meta"><a class="cl-name" href="${h(href)}">${h(p.name)}</a>${ver ? ` <span class="ver-pill">${h(ver)}</span>` : ''} ${badge(platformLabel(p.platform, lang))}${c.date ? ` <time datetime="${h(c.date)}">${h(fmtDate(c.date, lang))}</time>` : ''}</p><p class="cl-note">${h(c.notes)}</p>${action.label ? `<a class="cl-try" href="${h(action.href)}"${action.external ? ' rel="noopener noreferrer"' : ''}>${h(action.label)} →</a>` : ''}</div></li>`;
  }).join('')}</ol></details>`).join('');
  const body = `<article class="cl-page">${crumbNav}
    <header class="uses-head sky-head">${scene('orbit')}<p class="eyebrow">${h(author || 'DevOrbit')}</p><h1 class="glow-title">${t.changelogTitle}</h1>
    <p class="lead">${t.changelogDesc}</p>
    <div class="cl-head-actions"><span class="badge">${h(t.changelogCount(entries.length))}</span><a class="btn ghost" href="${h(link(base, lang, '/feed.xml'))}">${t.rssSub}</a>${items.length ? `<a class="btn ghost" href="#roadmap">${t.roadmap}</a><a class="btn ghost" href="#vote">${L(lang) === 'en' ? 'Suggest a project' : 'Đề xuất dự án'}</a>` : ''}<a class="btn ghost" href="${h(link(base, lang, '/devlog/'))}">${L(lang) === 'en' ? 'Devlog' : 'Hậu trường'}</a></div></header>
    ${newsfeedHtml}
    ${entries.length ? '<section class="release-picks" data-dynamic="1" hidden></section>' : ''}
    <h2 id="timeline">${t.timeline}</h2>
    ${groups.size > 1 ? `<nav class="month-nav" aria-label="${t.timeline}">${monthNav}</nav>` : ''}
    ${filterBar}
    <p class="cl-result" role="status" data-empty="${h(t.empty)}" hidden></p>
    ${groupsHtml || `<p class="empty">${t.empty}</p>`}${roadmap(items, base, lang, profile)}</article>`;
  return shell({ title: `${t.changelogTitle} · ${author || 'DevOrbit'}`, desc: t.changelogDesc, path: '/changelog/', base, image: shareImage(base, 'changelog'), jsonLd: crumbLd, body, author, lang, profile, searchItems: raw });
}

// Chỉ mục tìm kiếm tĩnh (/search-index.json và /en/search-index.json) — chỉ dữ liệu công khai đã duyệt.
export function renderSearchIndex({ items: raw, base, lang = 'vi', normalize = defaultNormalize }) {
  return JSON.stringify(catalogOrder(raw.map(p => localize(p, lang))).map(p => ({
    slug: p.slug, name: p.name, summary: p.summary, category: p.category,
    platform: p.platform, platformLabel: platformLabel(p.platform, lang),
    status: p.status, statusLabel: statusLabel(p.status, lang), tone: p.tone || 'blue',
    url: link(base, lang, pPath(p.slug)),
    version: (p.changelog || []).find(c => c.version)?.version || '',
    updated: latestLogDate(p), stack: p.stack || [],
    k: searchKey(p, normalize)
  })));
}

// RSS 2.0 feed (/feed.xml và /en/feed.xml): chỉ nội dung đã duyệt, thoát XML chuẩn.
export function renderFeed({ items: raw, author, base, lang = 'vi', product = '' }) {
  const t = T[L(lang)], items = catalogOrder(raw.filter(p => !product || p.slug === product).map(p => localize(p, lang)));
  const homeUrl = link(base, lang, product ? pPath(product) : '/'), selfUrl = link(base, lang, (product ? pPath(product) : '/') + 'feed.xml');
  const entries = [];
  for (const p of items) {
    const dated = releases(p);
    if (dated.length) {
      for (const c of dated) {
        const ver = c.version ? ' v' + c.version.replace(/^v/i, '') : '';
        entries.push({ guid: c.key, date: c.date || '', title: `${p.name}${ver}`, url: link(base, lang, pPath(p.slug)) + '#thay-doi', cat: platformLabel(p.platform, lang), desc: `${p.summary} — ${c.notes}` });
      }
    } else {
      entries.push({ date: '', title: p.name, url: link(base, lang, pPath(p.slug)), cat: platformLabel(p.platform, lang), desc: p.summary });
    }
  }
  entries.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title, 'vi'));
  const toRfc822 = d => d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(d + 'T00:00:00Z').toUTCString() : '';
  const body = entries.map(e => `  <item>
    <title>${h(e.title)}</title>
    <link>${h(e.url)}</link>
    <guid isPermaLink="false">${h(e.guid ? link(base, lang, '/release/' + e.guid) : e.url)}</guid>
    <category>${h(e.cat)}</category>${e.date ? `\n    <pubDate>${toRfc822(e.date)}</pubDate>` : ''}
    <description>${h(e.desc)}</description>
  </item>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>${h(product && items.length ? items[0].name + ' · ' + t.rssTitle : t.rssTitle)}</title>
  <link>${h(homeUrl)}</link>
  <atom:link href="${h(selfUrl)}" rel="self" type="application/rss+xml" />
  <description>${h(`${t.rssDesc} ${author || 'DevOrbit'}`)}</description>
  <language>${L(lang)}</language>
${body}
</channel>
</rss>\n`;
}
