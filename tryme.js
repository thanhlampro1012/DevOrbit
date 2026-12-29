(function (global) {
'use strict';
const STRINGS = {
vi: {
brand: 'TRYME',
suiteName: 'Trọn bộ Windows',
suiteDesc: 'PieWheel + Desktop Pet phối hợp trực tiếp trên cùng một màn hình.',
apps: {
suite: { label: 'Trọn bộ (2 app)', short: 'Trọn bộ', tagline: 'Thử cả 2 công cụ Windows phối hợp với nhau.' },
piewheel: { label: 'PieWheel', short: 'PieWheel', tagline: 'Menu tròn 8 cánh: giữ chuột phải hoặc Space → kéo → thả.' },
'desktop-pet': { label: 'Desktop Pet', short: 'Desktop Pet', tagline: 'Bạn nhỏ pixel đi dọc taskbar: vuốt ve, tập trung nhận xu, trang trí phòng.' }
},
controls: {
openWheel: 'Mở PieWheel',
openWheelHint: 'Giữ chuột phải trên nền, giữ Space hoặc bấm nút này',
toggleTheme: 'Đổi giao diện Sáng / Tối',
resetSandbox: 'Đặt lại phòng thử',
controlsToolbar: 'Thanh điều khiển TRYME',
appsTabs: 'Chọn ứng dụng thử',
desktopRegion: 'Màn hình Windows 11 giả lập',
guideSidebar: 'Hướng dẫn tương tác',
notesLabel: 'Nội dung ghi chú học tập',
textModes: ['HOA', 'thường', 'Bỏ dấu', 'JSON'],
snapBadges: { left: 'NỬA TRÁI', right: 'NỬA PHẢI', max: 'PHÓNG TO', center: 'CĂN GIỮA' },
micOn: 'Mic đang bật',
micOff: 'Mic đã tắt',
snapLeft: 'Chia nửa trái',
snapRight: 'Chia nửa phải',
maximize: 'Phóng to / Khôi phục',
pin: 'Ghim luôn ở trên',
unpin: 'Bỏ ghim trên cùng',
close: 'Đóng',
copy: 'Sao chép',
copied: 'Đã chép!',
petButton: 'Vuốt ve',
feedButton: 'Cho ăn',
focusButton: 'Tập trung 10s',
focusRunning: 'Đang tập trung…',
roomButton: 'Phòng nhỏ',
coins: 'xu',
downloadReal: 'Tải bản Windows thật',
viewRepo: 'Xem mã nguồn GitHub',
stepProgress: (done, total) => `Tiến độ thử: ${done}/${total} bước`,
allDoneTitle: 'Bạn đã trải nghiệm trọn vẹn!',
allDoneBody: 'Sẵn sàng dùng bản gốc siêu nhẹ ngay trên Windows 10/11 thật chưa?',
mobileHint: 'Chạm các nút bên dưới để trải nghiệm mượt trên màn hình nhỏ.'
},
compare: {
ariaLabel: 'So sánh bản Web TRYME và bản Windows gốc',
title: 'Bản Web vs Bản Windows gốc',
webTitle: 'Bản Web TRYME',
webSub: '0 cài đặt, mô phỏng nhanh',
webPoints: ['Chạy ngay trên trình duyệt, không cần tải', 'Mô phỏng 2 công cụ trong hộp cát an toàn'],
nativeTitle: 'Bản Windows gốc',
nativeSub: '~8 MB RAM, chạy trên mọi app thật',
nativePoints: ['Tắt Mic, ghim & chia cửa sổ toàn Windows', 'Nhị phân Win32 siêu nhẹ, không Electron'],
ctaDownload: 'Tải bản Windows gốc',
ctaRepo: 'Xem bản gốc trên GitHub'
},
windows: {
notes: {
title: 'Ghi chú · Study Notes',
defaultText: 'Khám phá PieWheel cùng Desktop Pet trên Windows 11',
helper: 'Chọn văn bản hoặc mở PieWheel → cánh 10h (Text Tools) để đổi HOA, bỏ dấu hoặc định dạng JSON.'
},
code: {
title: 'Trình soạn · theme.css',
helper: 'Cửa sổ thứ hai để thử chia đôi màn hình, ghim và làm mờ bằng PieWheel.'
}
},
slices: {
pin: { label: 'Ghim / Mờ', short: 'Ghim', sub: ['Ghim trên cùng', 'Mờ 80%', 'Mờ 55%', 'Rõ 100%'] },
snaplens: { label: 'SnapLens', short: 'SnapLens', sub: ['Quét OCR mẫu', 'Ghim thẻ ảnh', 'Soi mã màu'] },
snapRight: { label: 'Nửa phải', short: 'Phải', sub: ['Nửa phải', 'Phóng to', 'Căn giữa'] },
context: { label: 'Theo app', short: 'Theo app', sub: ['Tắt/bật Mic', 'Ghi chú nhanh', 'Copy mẫu'] },
notes: { label: 'Ghi chú & Mic', short: 'Ghi chú', sub: ['Ghi chú nhanh', 'Tắt/bật Mic', 'Hẹn giờ 10s'] },
history: { label: 'Lịch sử', short: 'Lịch sử', sub: ['Xem Clipboard', 'Xem SnapLens'] },
snapLeft: { label: 'Nửa trái', short: 'Trái', sub: ['Nửa trái', 'Khôi phục', 'Căn giữa'] },
textTools: { label: 'Text Tools', short: 'Chữ', sub: ['VIẾT HOA', 'viết thường', 'Bỏ dấu', 'Format JSON'] }
},
hud: {
micMutedToast: 'Đã tắt Microphone toàn máy',
micLiveToast: 'Đã bật lại Microphone',
snapToast: pos => ({ left: 'Đã ghim cửa sổ nửa trái', right: 'Đã ghim cửa sổ nửa phải', max: 'Đã phóng to cửa sổ', center: 'Đã căn giữa cửa sổ', normal: 'Đã khôi phục kích thước cửa sổ' }[pos] || 'Đã sắp xếp cửa sổ'),
pinToast: on => on ? 'Đã ghim cửa sổ luôn nổi trên cùng' : 'Đã bỏ ghim cửa sổ',
opacityToast: pct => `Độ mờ cửa sổ: ${pct}%`,
textToast: mode => `PieWheel Text Tools: ${mode}`,
ocrToast: 'SnapLens OCR: "TRYME · 0 cài đặt, thử ngay trên web"',
ocrBody: 'TRYME · 0 cài đặt, thử ngay trên trình duyệt',
colorBody: 'rgb(83, 155, 245) · Tương phản 6.2:1 trên #22272e',
timerStarted: (sec, label) => `Đếm ngược ${sec}s${label ? ' · ' + label : ''}`,
focusDone: coins => `Hoàn thành phiên tập trung! Bé nhận +${coins} xu`,
petToast: msg => `Desktop Pet · ${msg}`,
copied: txt => `Đã chép: "${txt.length > 36 ? txt.slice(0, 36) + '…' : txt}"`,
clipHistory: items => `Clipboard: ${items.slice(0, 3).join('  ·  ')}`,
notesReady: 'Cửa sổ Ghi chú đã sẵn sàng, bạn gõ luôn nhé'
},
pet: {
name: 'Miu Pixel',
greet: 'Chào bạn! Chạm vào mình hoặc bật phiên tập trung 10s nhé.',
petted: 'Miu thích lắm! (+2 xu)',
fed: 'Ngon quá! Đầy năng lượng (+3 xu)',
focusing: 'Đang tập trung cùng bạn…',
finished: 'Xuất sắc! Đã ghi vào Nhật ký (+10 xu)',
cosmeticEquipped: name => `Đã trang bị: ${name}`,
cosmeticUnequipped: name => `Đã tháo: ${name}`,
cosmeticUnlocked: name => `Đã mở khóa & trang bị: ${name}`,
decorPlaced: name => `Đã đặt trong phòng: ${name}`,
decorRemoved: name => `Đã cất khỏi phòng: ${name}`,
notEnoughCoins: need => `Cần ${need} xu (vuốt ve hoặc tập trung để kiếm thêm!)`,
roomTitle: 'Phòng nhỏ của Miu Pixel',
roomHint: 'Chọn phụ kiện và đồ trang trí bằng xu vừa kiếm được.',
roomSceneLabel: items => items ? `Phòng nhỏ của Miu Pixel với ${items}` : 'Phòng nhỏ ấm cúng của Miu Pixel',
diaryTitle: 'Nhật ký tập trung',
diaryEmpty: 'Chưa có phiên nào — bấm Tập trung 10s để ghi nhận.',
cosmetics: {
'hat-cozy': 'Mũ len ấm',
'scarf-warm': 'Khăn choàng',
'star-charm': 'Bùa sao'
},
decors: {
lamp: 'Đèn bàn ấm',
plant: 'Chậu cây nhỏ',
books: 'Kệ sách mini',
poster: 'Tranh quỹ đạo'
}
},
quests: {
suite: [
{ id: 'snap', title: 'Mở PieWheel & chia cửa sổ', hint: 'Giữ chuột phải (hoặc bấm nút Mở PieWheel) → chọn Nửa trái hoặc Nửa phải.' },
{ id: 'text', title: 'Đổi chữ với Text Tools', hint: 'Mở PieWheel → cánh Chữ, hoặc bấm HOA / Bỏ dấu trong cửa sổ Ghi chú.' },
{ id: 'pet', title: 'Tập trung cùng Desktop Pet', hint: 'Chạm Miu Pixel ở thanh taskbar → bấm Tập trung 10s (hoặc Vuốt ve).' }
],
piewheel: [
{ id: 'open', title: 'Bật vòng menu PieWheel', hint: 'Giữ chuột phải trên nền, giữ Space hoặc bấm nút Mở PieWheel.' },
{ id: 'snap', title: 'Chia đôi cửa sổ bằng 1 cử chỉ', hint: 'Kéo sang cánh 9h (Nửa trái) hoặc 3h (Nửa phải) rồi thả.' },
{ id: 'text', title: 'Biến đổi văn bản với Text Tools', hint: 'Mở PieWheel → cánh 10h (Text Tools) để đổi HOA hoặc Bỏ dấu.' }
],
'desktop-pet': [
{ id: 'pet', title: 'Chạm & tương tác bé trên taskbar', hint: 'Bấm vào Miu Pixel ở thanh taskbar → chọn Vuốt ve hoặc Cho ăn.' },
{ id: 'focus', title: 'Chạy phiên tập trung 10 giây', hint: 'Bấm Tập trung 10s để xem bé đồng hành, mở lại bé để xem đồng hồ đếm.' },
{ id: 'room', title: 'Đội phụ kiện hoặc bày phòng nhỏ', hint: 'Mở Phòng nhỏ để đội mũ/khăn hoặc đặt đèn, chậu cây bằng xu.' }
]
}
},
en: {
brand: 'TRYME',
suiteName: 'Windows Productivity Suite',
suiteDesc: 'PieWheel + Desktop Pet working together on one live desktop.',
apps: {
suite: { label: 'Full Suite (2 apps)', short: 'Full Suite', tagline: 'Try both Windows tools working together in real time.' },
piewheel: { label: 'PieWheel', short: 'PieWheel', tagline: '8-slice radial menu: hold Right-Click or Space → flick → release.' },
'desktop-pet': { label: 'Desktop Pet', short: 'Desktop Pet', tagline: 'Taskbar pixel companion: pet, focus timer for coins, cozy mini room.' }
},
controls: {
openWheel: 'Open PieWheel',
openWheelHint: 'Hold Right-Click on the desktop, hold Space, or press this button',
toggleTheme: 'Toggle Light / Dark wallpaper',
resetSandbox: 'Reset sandbox',
controlsToolbar: 'TRYME Controls',
appsTabs: 'Select demo app',
desktopRegion: 'Virtual Windows 11 Desktop',
guideSidebar: 'Interactive Guide',
notesLabel: 'Study Notes text',
textModes: ['UPPER', 'lower', 'ASCII', 'JSON'],
snapBadges: { left: 'LEFT', right: 'RIGHT', max: 'MAX', center: 'CENTER' },
micOn: 'Mic live',
micOff: 'Mic muted',
snapLeft: 'Snap left half',
snapRight: 'Snap right half',
maximize: 'Maximize / Restore',
pin: 'Pin always on top',
unpin: 'Unpin from top',
close: 'Close',
copy: 'Copy',
copied: 'Copied!',
petButton: 'Pet',
feedButton: 'Feed',
focusButton: 'Focus 10s',
focusRunning: 'Focusing…',
roomButton: 'Mini Room',
coins: 'coins',
downloadReal: 'Download for Windows',
viewRepo: 'View on GitHub',
stepProgress: (done, total) => `Interactive tour: ${done}/${total} steps`,
allDoneTitle: 'You experienced the real workflow!',
allDoneBody: 'Ready to install the ultra-light native app on Windows 10/11?',
mobileHint: 'Tap the controls below for a touch-friendly interactive preview.'
},
compare: {
ariaLabel: 'Compare TRYME Web and Native Windows version',
title: 'Web Preview vs Native Windows',
webTitle: 'TRYME Web',
webSub: 'Zero install, instant simulation',
webPoints: ['Runs directly in browser with zero setup', 'Simulates both tools inside a safe sandbox'],
nativeTitle: 'Native Windows',
nativeSub: '~8 MB RAM, works across all real apps',
nativePoints: ['System-wide Mic mute, pin & window snap', 'Ultra-light native Win32, zero Electron'],
ctaDownload: 'Download Native Windows',
ctaRepo: 'View Native App on GitHub'
},
windows: {
notes: {
title: 'Notes · Study Notes',
defaultText: 'Explore PieWheel and Desktop Pet on Windows 11',
helper: 'Open PieWheel → 10 o’clock (Text Tools) to switch case, strip accents, or format JSON.'
},
code: {
title: 'Editor · theme.css',
helper: 'A second window for trying PieWheel’s snap, pin and opacity actions.'
}
},
slices: {
pin: { label: 'Pin / Opacity', short: 'Pin', sub: ['Pin on top', '80% opacity', '55% opacity', '100% solid'] },
snaplens: { label: 'SnapLens', short: 'SnapLens', sub: ['Quick OCR', 'Pin card', 'Color picker'] },
snapRight: { label: 'Snap Right', short: 'Right', sub: ['Right half', 'Maximize', 'Center'] },
context: { label: 'App Action', short: 'App', sub: ['Toggle Mic', 'Quick Note', 'Copy sample'] },
notes: { label: 'Notes & Mic', short: 'Notes', sub: ['Quick Note', 'Toggle Mic', '10s Timer'] },
history: { label: 'History', short: 'History', sub: ['Clipboard', 'SnapLens Log'] },
snapLeft: { label: 'Snap Left', short: 'Left', sub: ['Left half', 'Restore', 'Center'] },
textTools: { label: 'Text Tools', short: 'Text', sub: ['UPPERCASE', 'lowercase', 'Strip accents', 'Format JSON'] }
},
hud: {
micMutedToast: 'Global Microphone muted',
micLiveToast: 'Microphone unmuted',
snapToast: pos => ({ left: 'Window snapped to left half', right: 'Window snapped to right half', max: 'Window maximized', center: 'Window centered', normal: 'Window restored' }[pos] || 'Window updated'),
pinToast: on => on ? 'Window pinned always on top' : 'Window unpinned',
opacityToast: pct => `Window opacity: ${pct}%`,
textToast: mode => `PieWheel Text Tools: ${mode}`,
ocrToast: 'SnapLens OCR: "TRYME · Zero install, try live in browser"',
ocrBody: 'TRYME · Zero install, try live in browser',
colorBody: 'rgb(83, 155, 245) · Contrast 6.2:1 on #22272e',
timerStarted: (sec, label) => `Countdown ${sec}s${label ? ' · ' + label : ''}`,
focusDone: coins => `Focus session complete! Buddy earned +${coins} coins`,
petToast: msg => `Desktop Pet · ${msg}`,
copied: txt => `Copied: "${txt.length > 36 ? txt.slice(0, 36) + '…' : txt}"`,
clipHistory: items => `Clipboard: ${items.slice(0, 3).join('  ·  ')}`,
notesReady: 'Notes is ready, start typing'
},
pet: {
name: 'Miu Pixel',
greet: 'Hi! Tap me or start a 10-second focus sprint.',
petted: 'Miu loves that! (+2 coins)',
fed: 'Yummy! Energy restored (+3 coins)',
focusing: 'Focusing alongside you…',
finished: 'Awesome! Logged in Focus Diary (+10 coins)',
cosmeticEquipped: name => `Equipped: ${name}`,
cosmeticUnequipped: name => `Unequipped: ${name}`,
cosmeticUnlocked: name => `Unlocked & equipped: ${name}`,
decorPlaced: name => `Placed in room: ${name}`,
decorRemoved: name => `Removed from room: ${name}`,
notEnoughCoins: need => `Needs ${need} coins (pet or focus to earn more!)`,
roomTitle: 'Miu Pixel’s Mini Room',
roomHint: 'Equip cosmetics or decorate using the coins you earned.',
roomSceneLabel: items => items ? `Miu Pixel’s Mini Room featuring ${items}` : 'Miu Pixel’s cozy Mini Room',
diaryTitle: 'Focus Diary',
diaryEmpty: 'No focus sprints yet — press Focus 10s to log one.',
cosmetics: {
'hat-cozy': 'Cozy Hat',
'scarf-warm': 'Warm Scarf',
'star-charm': 'Star Charm'
},
decors: {
lamp: 'Warm Desk Lamp',
plant: 'Potted Plant',
books: 'Mini Bookshelf',
poster: 'Orbit Poster'
}
},
quests: {
suite: [
{ id: 'snap', title: 'Open PieWheel & snap a window', hint: 'Hold Right-Click (or click Open PieWheel) → pick Snap Left or Snap Right.' },
{ id: 'text', title: 'Transform text with Text Tools', hint: 'Open PieWheel → Text, or press UPPER / ASCII in the Notes window.' },
{ id: 'pet', title: 'Interact or focus with Desktop Pet', hint: 'Click Miu Pixel on the taskbar → start Focus 10s (or Pet).' }
],
piewheel: [
{ id: 'open', title: 'Summon the PieWheel menu', hint: 'Hold Right-Click on the desktop, hold Space, or press Open PieWheel.' },
{ id: 'snap', title: 'Snap a window in one gesture', hint: 'Drag to 9 o’clock (Snap Left) or 3 o’clock (Snap Right) and release.' },
{ id: 'text', title: 'Transform text with Text Tools', hint: 'Open PieWheel → 10 o’clock (Text Tools) for UPPERCASE or Strip accents.' }
],
'desktop-pet': [
{ id: 'pet', title: 'Pet or feed your taskbar buddy', hint: 'Click Miu Pixel on the taskbar → choose Pet or Feed.' },
{ id: 'focus', title: 'Complete a 10s focus sprint', hint: 'Click Focus 10s to watch Miu focus, then reopen Miu to see the countdown.' },
{ id: 'room', title: 'Equip gear or decorate Mini Room', hint: 'Open Mini Room to equip a hat/scarf or toggle desk decor.' }
]
}
}
};
function getLang(lang) {
return String(lang || '').toLowerCase().startsWith('en') ? 'en' : 'vi';
}
function t(lang) {
return STRINGS[getLang(lang)];
}
const ICON_PATHS = {
wheel: '<circle cx="8" cy="8" r="6.2"/><circle cx="8" cy="8" r="2"/><path d="M8 1.8v4.2M8 10v4.2M1.8 8h4.2M10 8h4.2"/>',
mic: '<rect x="5.5" y="1.8" width="5" height="8" rx="2.5"/><path d="M3.2 7.8a4.8 4.8 0 0 0 9.6 0M8 12.6v2.1M5.5 14.7h5"/>',
micOff: '<path d="M2 2l12 12"/><path d="M6 4.1V3.5a2 2 0 0 1 4 0v4.3"/><path d="M12.7 8.4a4.8 4.8 0 0 1-.8 2.4M3.3 7.8a4.8 4.8 0 0 0 7.1 4.2M8 12.6v2.1M5.5 14.7h5"/>',
pin: '<path d="M9.8 2.3l3.9 3.9-1.4 1.4-1.1-.4-2.5 2.5.4 2.1-1.3 1.3-2.3-2.3-3 3-.9-.9 3-3-2.3-2.3 1.3-1.3 2.1.4 2.5-2.5-.4-1.1z"/>',
snapLeft: '<rect x="1.8" y="2.5" width="12.4" height="11" rx="1.6"/><path d="M8 2.5v11"/><rect x="3.2" y="4" width="3.4" height="8" rx=".6" fill="currentColor" stroke="none"/>',
snapRight: '<rect x="1.8" y="2.5" width="12.4" height="11" rx="1.6"/><path d="M8 2.5v11"/><rect x="9.4" y="4" width="3.4" height="8" rx=".6" fill="currentColor" stroke="none"/>',
maximize: '<rect x="2.5" y="2.5" width="11" height="11" rx="1.5"/>',
copy: '<rect x="5.5" y="5.5" width="8" height="8.5" rx="1.4"/><path d="M3.5 10.5H3a1.2 1.2 0 0 1-1.2-1.2V3A1.2 1.2 0 0 1 3 1.8h6.3A1.2 1.2 0 0 1 10.5 3v.6"/>',
check: '<path d="M3 8.5l3.2 3.2L13 4.8"/>',
download: '<path d="M8 2.2v8.2M4.8 7.5L8 10.7l3.2-3.2M2.5 13.5h11"/>',
moon: '<path d="M12.8 9.8A5.4 5.4 0 0 1 6.2 3.2a5.6 5.6 0 1 0 6.6 6.6z"/>',
sun: '<circle cx="8" cy="8" r="3"/><path d="M8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M12.6 3.4l-1.1 1.1M4.5 11.5l-1.1 1.1"/>',
reset: '<path d="M3 8a5 5 0 1 1 1.4 3.5"/><path d="M3 4.2V8h3.8"/>',
spark: '<path d="M8 1.8l1.4 4.1 4.1 1.4-4.1 1.4L8 12.8l-1.4-4.1-4.1-1.4 4.1-1.4z"/>',
text: '<path d="M3 4h10M8 4v9M5.5 13h5"/>',
lens: '<circle cx="7" cy="7" r="4.5"/><path d="M10.4 10.4l3.4 3.4"/>',
clock: '<circle cx="8" cy="8" r="6"/><path d="M8 4.6V8l2.5 1.5"/>',
heart: '<path d="M8 13.4s-5.2-3.2-5.2-6.8A3 3 0 0 1 8 4.7a3 3 0 0 1 5.2 1.9c0 3.6-5.2 6.8-5.2 6.8z"/>',
home: '<path d="M2.5 7.5L8 2.5l5.5 5V13.5h-4v-3.8h-3v3.8h-4z"/>',
note: '<rect x="3" y="2" width="10" height="12" rx="1.4"/><path d="M5.5 5.5h5M5.5 8.2h5M5.5 10.9h3"/>',
code: '<path d="M5.4 4.5L2 8l3.4 3.5M10.6 4.5L14 8l-3.4 3.5M9.1 3.2l-2.2 9.6"/>',
history: '<path d="M3 8a5 5 0 1 0 1.4-3.5L3 6"/><path d="M3 3v3h3M8 5.2V8l2 1.2"/>',
chevronRight: '<path d="M6 3.5L10.5 8 6 12.5"/>',
close: '<path d="M4 4l8 8M12 4l-8 8"/>'
};
function svgIcon(name, cls = 'tm-ico') {
const path = ICON_PATHS[name] || ICON_PATHS.spark;
return `<svg class="${cls}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${path}</svg>`;
}
const VALID_PRESETS = ['suite', 'piewheel', 'desktop-pet'];
function normalizePreset(preset) {
const clean = String(preset || '').trim().toLowerCase();
return VALID_PRESETS.includes(clean) ? clean : 'suite';
}
const COSMETIC_CATALOG = [
{ id: 'hat-cozy', slot: 'head', price: 0, sx: 0, sy: 192 },
{ id: 'scarf-warm', slot: 'neck', price: 4, sx: 32, sy: 192 },
{ id: 'star-charm', slot: 'charm', price: 8, sx: 64, sy: 192 }
];
const DECOR_CATALOG = [
{ id: 'lamp', price: 0 },
{ id: 'plant', price: 4 },
{ id: 'books', price: 6 },
{ id: 'poster', price: 10 }
];
function stripVietnameseAccents(text) {
return String(text || '')
.normalize('NFD')
.replace(/[\u0300-\u036f]/g, '')
.replace(/đ/g, 'd')
.replace(/Đ/g, 'D');
}
function transformText(text, mode) {
const src = String(text ?? '');
if (mode === 'upper') return src.toUpperCase();
if (mode === 'lower') return src.toLowerCase();
if (mode === 'ascii') return stripVietnameseAccents(src);
if (mode === 'json') {
try {
return JSON.stringify(JSON.parse(src), null, 2);
} catch {
return JSON.stringify({ note: src.trim(), tool: 'PieWheel', synced: true }, null, 2);
}
}
return src;
}
function defaultWindows(lang) {
const en = lang === 'en';
return {
notes: {
id: 'notes',
x: 4, y: 12, w: 46, h: 64,
snap: 'normal', z: 3, pinned: false, opacity: 100,
text: en
? 'Explore PieWheel and Desktop Pet on Windows 11'
: 'Khám phá PieWheel cùng Desktop Pet trên Windows 11'
},
code: {
id: 'code',
x: 52, y: 14, w: 44, h: 60,
snap: 'normal', z: 2, pinned: false, opacity: 100
}
};
}
function createInitialState({ lang = 'vi', preset = 'suite', theme = 'dark' } = {}) {
const normalizedLang = lang === 'en' ? 'en' : 'vi';
const validPreset = normalizePreset(preset);
const enabledApps = {
piewheel: validPreset === 'suite' || validPreset === 'piewheel',
'desktop-pet': validPreset === 'suite' || validPreset === 'desktop-pet'
};
return {
lang: normalizedLang,
preset: validPreset,
theme: theme === 'light' ? 'light' : 'dark',
enabledApps,
activeWindow: 'notes',
topZ: 3,
windows: defaultWindows(normalizedLang),
mic: { muted: false },
clipboard: {
history: ['#539bf5', '(12+8)*3', 'reschedule'],
latest: ''
},
snapCard: null,
focus: {
active: false,
remainingSec: 10,
totalSec: 10,
label: '',
sessionsDone: 0
},
hud: { toast: null },
pet: {
anim: 'idle',
x: 68,
dir: 1,
coins: 6,
unlockedCosmetics: ['hat-cozy'],
equipped: { head: 'hat-cozy', neck: null, charm: null },
unlockedDecor: ['lamp'],
placedDecor: ['lamp'],
roomOpen: false,
diary: [],
speech: ''
},
wheel: {
open: false,
x: 50,
y: 50,
activeSlice: -1,
subOpen: false
},
completedSteps: []
};
}
const PLUGIN_ID_RE = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const PLUGIN_VERSION_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const PLUGIN_ACTION_RE = /^[a-zA-Z][a-zA-Z0-9_-]{0,47}$/;
function isPlainObject(val) {
return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}
function validatePluginSpec(spec) {
if (!isPlainObject(spec)) {
throw new TypeError('Invalid TRYME plugin spec: expected a plain object');
}
const RESERVED_BUILTIN_PLUGIN_IDS = new Set(['piewheel', 'hud', 'desktop-pet']);
const id = spec.id;
if (typeof id !== 'string' || id.length > 48 || !PLUGIN_ID_RE.test(id)) {
throw new TypeError('Invalid TRYME plugin id: must be lowercase letters/digits separated by single hyphens (e.g. "quick-calc")');
}
if (RESERVED_BUILTIN_PLUGIN_IDS.has(id)) {
throw new TypeError(`Invalid TRYME plugin id "${id}": built-in core app IDs are reserved`);
}
if (!isPlainObject(spec.manifest)) {
throw new TypeError(`Invalid TRYME plugin "${id}": manifest object with { name, version, summary } is required`);
}
const name = typeof spec.manifest.name === 'string' ? spec.manifest.name.trim() : '';
const version = typeof spec.manifest.version === 'string' ? spec.manifest.version.trim() : '';
const summary = typeof spec.manifest.summary === 'string' ? spec.manifest.summary.trim() : '';
if (!name || name.length > 80) {
throw new TypeError(`Invalid TRYME plugin "${id}": manifest.name must be a non-empty string (<= 80 chars)`);
}
if (!version || !PLUGIN_VERSION_RE.test(version)) {
throw new TypeError(`Invalid TRYME plugin "${id}": manifest.version must follow semver (e.g. "1.0.0")`);
}
if (!summary || summary.length > 240) {
throw new TypeError(`Invalid TRYME plugin "${id}": manifest.summary must be a non-empty string (<= 240 chars)`);
}
const manifestOut = { name, version, summary };
if (spec.manifest.author !== undefined) {
if (typeof spec.manifest.author !== 'string' || !spec.manifest.author.trim() || spec.manifest.author.trim().length > 80) {
throw new TypeError(`Invalid TRYME plugin "${id}": manifest.author must be a non-empty string (<= 80 chars)`);
}
manifestOut.author = spec.manifest.author.trim();
}
if (spec.manifest.icon !== undefined) {
if (typeof spec.manifest.icon !== 'string' || !spec.manifest.icon.trim() || spec.manifest.icon.trim().length > 32) {
throw new TypeError(`Invalid TRYME plugin "${id}": manifest.icon must be a non-empty string (<= 32 chars)`);
}
manifestOut.icon = spec.manifest.icon.trim();
}
const hasMount = spec.mount !== undefined;
if (hasMount && typeof spec.mount !== 'function') {
throw new TypeError(`Invalid TRYME plugin "${id}": mount must be a function`);
}
const normalizedActions = {};
const hasActions = spec.actions !== undefined;
if (hasActions) {
if (!isPlainObject(spec.actions)) {
throw new TypeError(`Invalid TRYME plugin "${id}": actions must be a plain object`);
}
const keys = Object.keys(spec.actions);
if (!keys.length) {
throw new TypeError(`Invalid TRYME plugin "${id}": actions cannot be empty`);
}
for (const key of keys) {
if (!PLUGIN_ACTION_RE.test(key)) {
throw new TypeError(`Invalid TRYME plugin "${id}": invalid action name "${key}"`);
}
const entry = spec.actions[key];
if (typeof entry === 'function') {
normalizedActions[key] = Object.freeze({ run: entry, label: key, summary: '' });
} else if (isPlainObject(entry) && typeof entry.run === 'function') {
normalizedActions[key] = Object.freeze({
run: entry.run,
label: typeof entry.label === 'string' && entry.label.trim() ? entry.label.trim() : key,
summary: typeof entry.summary === 'string' ? entry.summary.trim() : ''
});
} else {
throw new TypeError(`Invalid TRYME plugin "${id}": action "${key}" must be a function or { run }`);
}
}
}
if (!hasMount && !hasActions) {
throw new TypeError(`Invalid TRYME plugin "${id}": must provide mount(ctx) and/or actions`);
}
return Object.freeze({
id,
manifest: Object.freeze(manifestOut),
mount: hasMount ? spec.mount : null,
actions: Object.freeze(normalizedActions)
});
}
const globalPluginRegistry = new Map();
const liveKernelRefs = new Set();
function getLiveKernels() {
const active = [];
for (const ref of [...liveKernelRefs]) {
const k = typeof ref.deref === 'function' ? ref.deref() : ref;
if (!k) {
liveKernelRefs.delete(ref);
} else {
active.push(k);
}
}
return active;
}
function recordMountedKernel(entry, k, unreg) {
entry.kernelUnregs.set(k, unreg);
entry.mountedRefs.add(typeof WeakRef === 'function' ? new WeakRef(k) : k);
}
function detachEntryFromMountedKernels(entry) {
for (const ref of [...entry.mountedRefs]) {
const k = typeof ref.deref === 'function' ? ref.deref() : ref;
entry.mountedRefs.delete(ref);
if (!k) continue;
const fn = entry.kernelUnregs.get(k);
if (typeof fn === 'function') {
entry.kernelUnregs.delete(k);
try { fn(); } catch {}
}
}
}
function registerPlugin(spec, options = {}) {
const normalized = validatePluginSpec(spec);
const override = Boolean(options && options.override === true);
const prevEntry = globalPluginRegistry.get(normalized.id);
if (prevEntry && !override) {
throw new Error(`TRYME plugin "${normalized.id}" is already registered. Pass { override: true } to replace it.`);
}
const entry = { spec: normalized, kernelUnregs: new WeakMap(), mountedRefs: new Set() };
const mountedNow = [];
const activeKernels = getLiveKernels();
try {
for (const k of activeKernels) {
const unreg = k._attachNormalizedSdkPlugin(normalized, { override });
recordMountedKernel(entry, k, unreg);
mountedNow.push({ k, unreg });
}
} catch (err) {
for (const item of mountedNow) {
try { item.unreg(); } catch {}
}
if (prevEntry) {
for (const item of mountedNow) {
try {
const restored = item.k._attachNormalizedSdkPlugin(prevEntry.spec, { override: true });
recordMountedKernel(prevEntry, item.k, restored);
} catch {}
}
}
throw err;
}
if (prevEntry) {
const replaced = new Set(activeKernels);
for (const ref of [...prevEntry.mountedRefs]) {
const k = typeof WeakRef === 'function' && ref instanceof WeakRef ? ref.deref() : ref;
if (!k) {
prevEntry.mountedRefs.delete(ref);
continue;
}
if (!replaced.has(k)) {
const oldUnreg = prevEntry.kernelUnregs.get(k);
if (typeof oldUnreg === 'function') {
try { oldUnreg(); } catch {}
}
prevEntry.mountedRefs.delete(ref);
}
}
}
globalPluginRegistry.set(normalized.id, entry);
let removed = false;
return function unregister() {
if (removed) return false;
removed = true;
if (globalPluginRegistry.get(normalized.id) !== entry) return false;
globalPluginRegistry.delete(normalized.id);
detachEntryFromMountedKernels(entry);
return true;
};
}
function listPlugins() {
return Array.from(globalPluginRegistry.values(), ({ spec }) => ({
id: spec.id,
manifest: { ...spec.manifest },
actions: Object.keys(spec.actions),
hasMount: Boolean(spec.mount)
}));
}
function createTryMeKernel(options = {}) {
let state = createInitialState(options);
const listeners = new Map();
const plugins = new Map();
function on(event, fn) {
if (!listeners.has(event)) listeners.set(event, new Set());
listeners.get(event).add(fn);
return () => off(event, fn);
}
function off(event, fn) {
listeners.get(event)?.delete(fn);
}
function emit(event, payload) {
const set = listeners.get(event);
if (set) {
for (const fn of [...set]) fn(payload, state);
}
if (event !== '*') {
const any = listeners.get('*');
if (any) {
for (const fn of [...any]) fn({ event, payload }, state);
}
}
}
function setState(updater, eventName = 'state:change', payload = null) {
const next = typeof updater === 'function' ? updater(state) : { ...state, ...updater };
state = next;
emit('state:change', { eventName, payload, state });
if (eventName && eventName !== 'state:change') emit(eventName, payload);
return state;
}
function getState() {
return state;
}
function focusWindow(id) {
if (!state.windows[id]) return;
const nextZ = state.topZ + 1;
setState(s => ({
...s,
activeWindow: id,
topZ: nextZ,
windows: { ...s.windows, [id]: { ...s.windows[id], z: nextZ } }
}), 'window:focus', { id });
}
function moveWindow(id, xPct, yPct) {
const win = state.windows[id];
if (!win) return;
const def = defaultWindows(state.lang)[id];
const w = win.snap === 'max' && def ? def.w : win.w;
const h = win.snap === 'max' && def ? def.h : win.h;
const maxX = Math.max(0, 100 - Math.min(w, 85));
const maxY = Math.max(8, 100 - Math.min(h, 88));
const x = Math.max(0, Math.min(maxX, xPct));
const y = Math.max(8, Math.min(maxY, yPct));
setState(s => ({
...s,
windows: { ...s.windows, [id]: { ...s.windows[id], x, y, w, h, snap: 'normal' } }
}), 'window:move', { id, x, y, w, h });
}
function snapWindow(id, snap) {
const targetId = id && state.windows[id] ? id : state.activeWindow;
const win = state.windows[targetId];
if (!win) return;
const presets = {
left: { x: 1.5, y: 11, w: 47.5, h: 75, snap: 'left' },
right: { x: 51, y: 11, w: 47.5, h: 75, snap: 'right' },
max: { x: 1.5, y: 11, w: 97, h: 75, snap: 'max' },
center: { x: 18, y: 14, w: 64, h: 68, snap: 'center' },
normal: defaultWindows(state.lang)[targetId] || { x: 6, y: 14, w: 46, h: 60, snap: 'normal' }
};
const geom = presets[snap] || presets.normal;
const nextZ = state.topZ + 1;
setState(s => ({
...s,
activeWindow: targetId,
topZ: nextZ,
windows: {
...s.windows,
[targetId]: { ...s.windows[targetId], x: geom.x, y: geom.y, w: geom.w, h: geom.h, snap: geom.snap, z: nextZ }
}
}), 'window:snap', { id: targetId, snap: geom.snap });
}
function togglePinWindow(id) {
const targetId = id && state.windows[id] ? id : state.activeWindow;
const win = state.windows[targetId];
if (!win) return;
const pinned = !win.pinned;
setState(s => ({
...s,
windows: { ...s.windows, [targetId]: { ...s.windows[targetId], pinned } }
}), 'window:pin', { id: targetId, pinned });
return pinned;
}
function setWindowOpacity(id, opacity) {
const targetId = id && state.windows[id] ? id : state.activeWindow;
if (!state.windows[targetId]) return;
const clamped = Math.max(45, Math.min(100, Number(opacity) || 100));
setState(s => ({
...s,
windows: { ...s.windows, [targetId]: { ...s.windows[targetId], opacity: clamped } }
}), 'window:opacity', { id: targetId, opacity: clamped });
}
function setNotesText(text, source = 'user', mode = '') {
setState(s => ({
...s,
windows: { ...s.windows, notes: { ...s.windows.notes, text: String(text) } }
}), source === 'piewheel' ? 'text:transform' : 'notes:edit', { text: String(text), source, mode });
}
function toggleMic(source = 'taskbar') {
const muted = !state.mic.muted;
setState(s => ({ ...s, mic: { muted } }), 'mic:toggle', { muted, source });
return muted;
}
function copyToClipboard(text, { ignoreHistory = false, source = 'app' } = {}) {
const clean = String(text || '').trim();
if (!clean) return false;
if (ignoreHistory) {
emit('clipboard:temp', { text: clean, source });
return false;
}
const history = [clean, ...state.clipboard.history.filter(x => x !== clean)].slice(0, 8);
setState(s => ({ ...s, clipboard: { history, latest: clean } }), 'clipboard:copy', { text: clean, source });
return true;
}
function showHudToast(message, kind = 'info') {
setState(s => ({
...s,
hud: { toast: { message: String(message), kind, id: Date.now() } }
}), 'hud:toast', { message: String(message), kind });
}
function clearHudToast() {
if (!state.hud.toast) return;
setState(s => ({ ...s, hud: { toast: null } }), 'hud:toast-clear', {});
}
function triggerSnapLens(mode = 'ocr') {
const hud = t(state.lang).hud;
const card = {
mode,
title: mode === 'color' ? '#539bf5 · GitHub Accent' : 'SnapLens OCR',
body: mode === 'color' ? hud.colorBody : hud.ocrBody
};
setState(s => ({ ...s, snapCard: card }), 'snaplens:capture', card);
return card;
}
function dismissSnapCard() {
setState(s => ({ ...s, snapCard: null }), 'snaplens:dismiss', {});
}
function startFocus(seconds = 10, label = '') {
const total = Math.max(3, Math.min(3600, Number(seconds) || 10));
setState(s => ({
...s,
focus: { ...s.focus, active: true, remainingSec: total, totalSec: total, label },
pet: { ...s.pet, anim: 'idle' }
}), 'focus:start', { totalSec: total, label });
}
function tickFocus() {
if (!state.focus.active) return false;
const next = state.focus.remainingSec - 1;
if (next > 0) {
setState(s => ({ ...s, focus: { ...s.focus, remainingSec: next } }), 'focus:tick', { remainingSec: next });
return false;
}
const reward = 10;
const entry = { at: new Date().toISOString().slice(11, 16), sec: state.focus.totalSec, coins: reward, label: state.focus.label };
setState(s => ({
...s,
focus: { ...s.focus, active: false, remainingSec: 0, sessionsDone: s.focus.sessionsDone + 1 },
pet: {
...s.pet,
anim: 'jump',
coins: s.pet.coins + reward,
diary: [entry, ...s.pet.diary].slice(0, 6)
}
}), 'focus:complete', { reward, entry });
return true;
}
function interactPet(action) {
const reward = action === 'feed' ? 3 : 2;
const anim = action === 'feed' ? 'eating' : 'happy';
setState(s => ({
...s,
pet: { ...s.pet, anim, coins: s.pet.coins + reward }
}), 'pet:interact', { action, reward });
return reward;
}
function togglePetCosmetic(cosmeticId) {
const item = COSMETIC_CATALOG.find(c => c.id === cosmeticId);
if (!item) return { ok: false, reason: 'unknown' };
const unlocked = state.pet.unlockedCosmetics.includes(item.id);
if (!unlocked && state.pet.coins < item.price) {
return { ok: false, reason: 'coins', need: item.price };
}
const currentlyEquipped = state.pet.equipped[item.slot] === item.id;
const nextCoins = unlocked ? state.pet.coins : state.pet.coins - item.price;
const nextUnlocked = unlocked ? state.pet.unlockedCosmetics : [...state.pet.unlockedCosmetics, item.id];
const nextEquipped = { ...state.pet.equipped, [item.slot]: currentlyEquipped ? null : item.id };
setState(s => ({
...s,
pet: {
...s.pet,
coins: nextCoins,
unlockedCosmetics: nextUnlocked,
equipped: nextEquipped,
anim: 'happy'
}
}), 'pet:cosmetic', { id: item.id, equipped: !currentlyEquipped, unlockedNow: !unlocked });
return { ok: true, equipped: !currentlyEquipped, unlockedNow: !unlocked };
}
function togglePetDecor(decorId) {
const item = DECOR_CATALOG.find(d => d.id === decorId);
if (!item) return { ok: false, reason: 'unknown' };
const unlocked = state.pet.unlockedDecor.includes(item.id);
if (!unlocked && state.pet.coins < item.price) {
return { ok: false, reason: 'coins', need: item.price };
}
const placed = state.pet.placedDecor.includes(item.id);
const nextCoins = unlocked ? state.pet.coins : state.pet.coins - item.price;
const nextUnlocked = unlocked ? state.pet.unlockedDecor : [...state.pet.unlockedDecor, item.id];
const nextPlaced = placed ? state.pet.placedDecor.filter(x => x !== item.id) : [...state.pet.placedDecor, item.id];
setState(s => ({
...s,
pet: {
...s.pet,
coins: nextCoins,
unlockedDecor: nextUnlocked,
placedDecor: nextPlaced
}
}), 'pet:decor', { id: item.id, placed: !placed, unlockedNow: !unlocked });
return { ok: true, placed: !placed, unlockedNow: !unlocked };
}
function setPetRoomOpen(open) {
setState(s => ({ ...s, pet: { ...s.pet, roomOpen: !!open } }), 'pet:room', { open: !!open });
}
function setPetPosition(x, dir, anim) {
setState(s => ({
...s,
pet: { ...s.pet, x, dir, anim: anim || s.pet.anim }
}), 'pet:move', { x, dir });
}
function setPreset(preset) {
const valid = normalizePreset(preset);
const next = createInitialState({ lang: state.lang, preset: valid, theme: state.theme });
state = next;
emit('preset:change', { preset: valid });
emit('state:change', { eventName: 'preset:change', payload: { preset: valid }, state });
}
function setTheme(theme) {
if (theme !== 'light' && theme !== 'dark') return state.theme;
if (state.theme === theme) return theme;
setState(s => ({ ...s, theme }), 'theme:change', { theme });
return theme;
}
function toggleTheme() {
return setTheme(state.theme === 'dark' ? 'light' : 'dark');
}
function toggleAppEnabled(appId) {
if (!Object.hasOwn(state.enabledApps, appId)) return;
const enabled = !state.enabledApps[appId];
setState(s => ({
...s,
enabledApps: { ...s.enabledApps, [appId]: enabled }
}), 'app:toggle', { appId, enabled });
}
function reset() {
const next = createInitialState({ lang: state.lang, preset: state.preset, theme: state.theme });
state = next;
emit('sandbox:reset', { preset: state.preset });
emit('state:change', { eventName: 'sandbox:reset', payload: null, state });
}
function markStepDone(stepId) {
if (!stepId || state.completedSteps.includes(stepId)) return false;
setState(s => ({
...s,
completedSteps: [...s.completedSteps, stepId]
}), 'quest:step', { stepId });
return true;
}
function cleanupPluginEntry(entry) {
if (!entry || entry.cleaned) return;
entry.cleaned = true;
for (const unsub of entry.scopedUnsubs || []) {
try { unsub(); } catch {}
}
if (entry.scopedUnsubs) entry.scopedUnsubs.length = 0;
if (typeof entry.cleanup === 'function') {
try { entry.cleanup(); } catch {}
}
}
function attachNormalizedSdkPlugin(normalized, regOptions = {}) {
const override = Boolean(regOptions && regOptions.override === true);
const existing = plugins.get(normalized.id);
if (existing && !override) {
throw new Error(`TRYME plugin "${normalized.id}" is already registered. Pass { override: true } to replace it.`);
}
const scopedUnsubs = [];
const ctx = Object.freeze({
pluginId: normalized.id,
manifest: normalized.manifest,
kernel: api,
getState,
on: (event, fn) => {
const unsub = on(event, fn);
scopedUnsubs.push(unsub);
return unsub;
},
emit,
showHudToast,
copyToClipboard,
setNotesText: (text, mode = '') => setNotesText(text, normalized.id, mode),
snapWindow,
runAction: (actionName, payload) => runPluginAction(normalized.id, actionName, payload)
});
let mountRet = null;
if (normalized.mount) {
try {
mountRet = normalized.mount(ctx);
} catch (err) {
for (const unsub of scopedUnsubs) {
try { unsub(); } catch {}
}
throw err;
}
}
const cleanup = typeof mountRet === 'function'
? mountRet
: (mountRet && typeof mountRet.dispose === 'function' ? () => mountRet.dispose() : null);
if (existing) cleanupPluginEntry(existing);
const entry = {
id: normalized.id,
builtin: false,
manifest: normalized.manifest,
actions: normalized.actions,
hasMount: Boolean(normalized.mount),
instance: mountRet || {},
ctx,
scopedUnsubs,
cleanup,
cleaned: false
};
plugins.set(normalized.id, entry);
emit('plugin:register', { id: normalized.id, manifest: normalized.manifest, actions: Object.keys(normalized.actions) });
let removed = false;
return function unregister() {
if (removed) return false;
removed = true;
if (plugins.get(normalized.id) !== entry) return false;
plugins.delete(normalized.id);
cleanupPluginEntry(entry);
emit('plugin:unregister', { id: normalized.id });
return true;
};
}
function attachSdkPlugin(spec, regOptions = {}) {
return attachNormalizedSdkPlugin(validatePluginSpec(spec), regOptions);
}
function registerKernelPlugin(plugin, regOptions = {}) {
if (isPlainObject(plugin) && typeof plugin.init === 'function') {
if (typeof plugin.id !== 'string' || !plugin.id.trim()) {
throw new TypeError('Invalid TRYME plugin contract: requires { id, init(kernel) }');
}
const existing = plugins.get(plugin.id);
if (existing && !regOptions?.override) return existing.instance;
if (existing) cleanupPluginEntry(existing);
const instance = plugin.init(api) || {};
const manifest = isPlainObject(plugin.manifest) ? Object.freeze({ ...plugin.manifest }) : null;
plugins.set(plugin.id, {
id: plugin.id,
builtin: true,
manifest,
actions: Object.freeze({}),
hasMount: true,
instance,
ctx: null,
scopedUnsubs: [],
cleanup: typeof instance.dispose === 'function' ? () => instance.dispose() : null,
cleaned: false
});
return instance;
}
return attachSdkPlugin(plugin, regOptions);
}
function listKernelPlugins() {
return Array.from(plugins.values(), p => ({
id: p.id,
manifest: p.manifest ? { ...p.manifest } : null,
actions: Object.keys(p.actions || {}),
hasMount: Boolean(p.hasMount),
builtin: Boolean(p.builtin)
}));
}
function runPluginAction(pluginId, actionName, payload) {
const entry = plugins.get(pluginId);
if (!entry) {
throw new Error(`TRYME plugin "${pluginId}" is not registered`);
}
const action = entry.actions && entry.actions[actionName];
if (!action || typeof action.run !== 'function') {
throw new Error(`TRYME plugin "${pluginId}" does not define action "${actionName}"`);
}
const result = action.run(entry.ctx, payload);
emit('plugin:action', { pluginId, action: actionName, payload });
return result;
}
let kernelRef = null;
function dispose() {
if (kernelRef) {
liveKernelRefs.delete(kernelRef);
kernelRef = null;
}
for (const [id, entry] of [...plugins.entries()]) {
plugins.delete(id);
cleanupPluginEntry(entry);
}
}
const api = {
on, off, emit, getState, setState,
focusWindow, moveWindow, snapWindow, togglePinWindow, setWindowOpacity, setNotesText,
toggleMic, copyToClipboard, showHudToast, clearHudToast,
triggerSnapLens, dismissSnapCard,
startFocus, tickFocus,
interactPet, togglePetCosmetic, togglePetDecor, setPetRoomOpen, setPetPosition,
setPreset, setTheme, toggleTheme, toggleAppEnabled, reset, markStepDone,
registerPlugin: registerKernelPlugin,
listPlugins: listKernelPlugins,
runPluginAction,
dispose,
_attachNormalizedSdkPlugin: attachNormalizedSdkPlugin
};
if (options.includeGlobalPlugins !== false) {
for (const entry of globalPluginRegistry.values()) {
const unreg = attachNormalizedSdkPlugin(entry.spec, { override: true });
recordMountedKernel(entry, api, unreg);
}
if (options.syncGlobal === true) {
kernelRef = typeof WeakRef === 'function' ? new WeakRef(api) : api;
liveKernelRefs.add(kernelRef);
}
}
return api;
}
const PIE_SLICES = [
{ id: 'pin',       angleDeg: -90, icon: 'pin',       accent: 'blue' },
{ id: 'snaplens',  angleDeg: -45, icon: 'lens',      accent: 'teal' },
{ id: 'snapRight', angleDeg:   0, icon: 'snapRight', accent: 'blue' },
{ id: 'context',   angleDeg:  45, icon: 'spark',     accent: 'violet' },
{ id: 'notes',     angleDeg:  90, icon: 'note',      accent: 'blue' },
{ id: 'history',   angleDeg: 135, icon: 'history',   accent: 'amber' },
{ id: 'snapLeft',  angleDeg: 180, icon: 'snapLeft',  accent: 'blue' },
{ id: 'textTools', angleDeg: 225, icon: 'text',      accent: 'emerald' }
];
function resolveSliceFromDelta(dx, dy, deadzone = 26) {
const dist = Math.hypot(dx, dy);
if (dist < deadzone) return -1;
let deg = (Math.atan2(dy, dx) * 180) / Math.PI; // -180..180, 0 là 3h, -90 là 12h
let shifted = (deg + 90 + 360 + 22.5) % 360;
return Math.floor(shifted / 45) % 8;
}
function executePieAction(kernel, sliceId, subIndex = 0) {
const state = kernel.getState();
const str = t(state.lang);
const active = state.activeWindow;
const openNotes = () => {
kernel.focusWindow('notes');
kernel.showHudToast(str.hud.notesReady, 'info');
};
switch (sliceId) {
case 'pin': {
if (subIndex === 1) kernel.setWindowOpacity(active, 80);
else if (subIndex === 2) kernel.setWindowOpacity(active, 55);
else if (subIndex === 3) kernel.setWindowOpacity(active, 100);
else kernel.togglePinWindow(active);
break;
}
case 'snaplens': {
const mode = subIndex === 2 ? 'color' : 'ocr';
kernel.triggerSnapLens(mode);
if (mode === 'color') kernel.copyToClipboard('#539bf5', { source: 'snaplens' });
break;
}
case 'snapRight': {
if (subIndex === 1) kernel.snapWindow(active, 'max');
else if (subIndex === 2) kernel.snapWindow(active, 'center');
else kernel.snapWindow(active, 'right');
break;
}
case 'snapLeft': {
if (subIndex === 1) kernel.snapWindow(active, 'normal');
else if (subIndex === 2) kernel.snapWindow(active, 'center');
else kernel.snapWindow(active, 'left');
break;
}
case 'context': {
if (subIndex === 0) {
kernel.toggleMic('piewheel');
} else if (subIndex === 1) {
openNotes();
} else {
const sample = active === 'code' ? '#539bf5' : '(12+8)*3';
kernel.copyToClipboard(sample, { source: 'piewheel' });
}
break;
}
case 'notes': {
if (subIndex === 1) {
kernel.toggleMic('piewheel');
} else if (subIndex === 2) {
kernel.startFocus(10, state.lang === 'en' ? 'Quick Sprint' : 'Tập trung nhanh');
} else {
openNotes();
}
break;
}
case 'history': {
if (subIndex === 1) kernel.triggerSnapLens('ocr');
else kernel.showHudToast(str.hud.clipHistory(state.clipboard.history), 'info');
break;
}
case 'textTools': {
const modes = ['upper', 'lower', 'ascii', 'json'];
const mode = modes[subIndex] || 'upper';
const labels = str.slices.textTools.sub;
const curText = state.windows.notes.text;
const nextText = transformText(curText, mode);
kernel.copyToClipboard(nextText, { ignoreHistory: true, source: 'piewheel-text' });
kernel.focusWindow('notes');
kernel.setNotesText(nextText, 'piewheel', labels[subIndex] || mode);
break;
}
default:
return false;
}
kernel.emit('piewheel:execute', { sliceId, subIndex });
return true;
}
const pieWheelPlugin = {
id: 'piewheel',
manifest: {
name: 'PieWheel',
version: '0.2.0',
summary: '8-slice radial menu with SVG sector wedges, vector ray, and drag-through sub-ring.'
},
init(kernel) {
function openAt(xPct = 50, yPct = 48) {
const x = Math.max(18, Math.min(82, xPct));
const y = Math.max(24, Math.min(72, yPct));
kernel.setState(s => ({
...s,
wheel: { open: true, x, y, activeSlice: -1, subOpen: false }
}), 'piewheel:open', { x, y });
}
function close() {
if (!kernel.getState().wheel.open) return;
kernel.setState(s => ({
...s,
wheel: { ...s.wheel, open: false, activeSlice: -1, subOpen: false }
}), 'piewheel:close', {});
}
function setHover(index, subOpen = false) {
const w = kernel.getState().wheel;
if (w.activeSlice === index && w.subOpen === subOpen) return;
kernel.setState(s => ({
...s,
wheel: { ...s.wheel, activeSlice: index, subOpen: index >= 0 ? subOpen : false }
}), 'piewheel:hover', { index, subOpen });
}
function commit(sliceId, subIndex = 0) {
close();
return executePieAction(kernel, sliceId, subIndex);
}
return { openAt, close, setHover, commit, slices: PIE_SLICES };
}
};
const hudPlugin = {
id: 'hud',
manifest: {
name: 'HUD',
version: '0.2.0',
summary: 'Short top-edge toasts for PieWheel and Desktop Pet actions.'
},
init(kernel) {
let toastTimer = null;
function armToastTimer(durationMs = 3400) {
if (toastTimer) clearTimeout(toastTimer);
toastTimer = setTimeout(() => {
toastTimer = null;
kernel.clearHudToast();
}, durationMs);
}
function pushHud(message, kind = 'info', durationMs = 3400) {
kernel.showHudToast(message, kind);
armToastTimer(durationMs);
}
const unsubs = [
kernel.on('hud:toast', () => armToastTimer(3400)),
kernel.on('preset:change', () => { if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; } }),
kernel.on('sandbox:reset', () => { if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; } }),
kernel.on('mic:toggle', ({ muted }, s) => {
const str = t(s.lang).hud;
pushHud(muted ? str.micMutedToast : str.micLiveToast, muted ? 'warn' : 'ok');
}),
kernel.on('window:snap', ({ snap }, s) => {
pushHud(t(s.lang).hud.snapToast(snap), 'info');
}),
kernel.on('window:pin', ({ pinned }, s) => {
pushHud(t(s.lang).hud.pinToast(pinned), 'info');
}),
kernel.on('window:opacity', ({ opacity }, s) => {
pushHud(t(s.lang).hud.opacityToast(opacity), 'info');
}),
kernel.on('text:transform', ({ mode }, s) => {
pushHud(t(s.lang).hud.textToast(mode || 'Text'), 'ok');
}),
kernel.on('snaplens:capture', (_p, s) => {
pushHud(t(s.lang).hud.ocrToast, 'ok');
}),
kernel.on('focus:start', ({ totalSec, label }, s) => {
pushHud(t(s.lang).hud.timerStarted(totalSec, label), 'info');
}),
kernel.on('focus:complete', ({ reward }, s) => {
pushHud(t(s.lang).hud.focusDone(reward), 'ok', 4200);
}),
kernel.on('pet:interact', ({ action }, s) => {
const msg = action === 'feed' ? t(s.lang).pet.fed : t(s.lang).pet.petted;
pushHud(t(s.lang).hud.petToast(msg), 'ok');
}),
kernel.on('clipboard:copy', ({ text }, s) => {
pushHud(t(s.lang).hud.copied(text), 'ok');
})
];
function dispose() {
if (toastTimer) clearTimeout(toastTimer);
for (const fn of unsubs) fn();
}
return { pushHud, dispose };
}
};
const PET_ANIMATIONS = {
idle: {
durationMs: 250,
frames: [[0,0,0,0,0,0,0,0],[32,0,0,0,0,0,0,0],[64,0,0,1,0,1,0,1],[96,0,0,1,0,1,0,1],[128,0,0,1,0,1,0,1],[160,0,0,0,0,0,0,0]]
},
walk: {
durationMs: 100,
frames: [[0,32,0,0,0,0,0,0],[32,32,0,1,0,1,0,1],[64,32,0,0,0,0,0,0],[96,32,0,1,0,1,0,1],[128,32,0,0,0,0,0,0],[160,32,0,1,0,1,0,1]]
},
sleep: {
durationMs: 400,
frames: [[0,64,-1,8,-2,2,-2,2],[32,64,-1,9,-2,2,-2,2],[64,64,-1,8,-2,2,-2,2],[96,64,-1,9,-2,2,-2,2]]
},
happy: {
durationMs: 100,
frames: [[0,96,0,-1,0,0,0,0],[32,96,0,-2,0,0,0,0],[64,96,0,-1,0,0,0,0],[96,96,0,0,0,0,0,0]]
},
eating: {
durationMs: 120,
frames: [[0,128,1,2,-1,1,-1,1],[32,128,1,4,-1,1,-1,1],[64,128,1,5,-1,1,-1,1],[96,128,1,3,-1,1,-1,1]]
},
play: {
durationMs: 100,
frames: [[0,160,0,1,-1,0,-1,0],[32,160,0,2,-1,0,-1,0],[64,160,0,1,-1,0,-1,0],[96,160,0,2,-1,0,-1,0]]
},
wave: {
durationMs: 160,
frames: [[0,224,0,0,0,0,0,0],[32,224,0,-1,0,0,0,0],[192,224,0,0,0,0,0,0],[224,224,0,0,0,0,0,0]]
},
jump: {
durationMs: 140,
frames: [[64,224,0,-2,0,-2,0,-2],[96,224,0,-5,0,-4,0,-4],[96,192,0,-3,0,-3,0,-3],[128,192,0,1,0,0,0,0]]
}
};
function renderPetSprite(ctx, atlasImg, petState, frameIndex) {
if (!ctx) return;
const size = 64;
const scale = size / 32;
ctx.clearRect(0, 0, size, size);
ctx.imageSmoothingEnabled = false;
const anim = PET_ANIMATIONS[petState.anim] || PET_ANIMATIONS.idle;
const frame = anim.frames[frameIndex % anim.frames.length];
const [sx, sy, hx, hy, nx, ny, cx, cy] = frame;
const anchors = { head: [hx, hy], neck: [nx, ny], charm: [cx, cy] };
if (atlasImg && atlasImg.complete && atlasImg.naturalWidth > 0) {
ctx.save();
if (petState.dir < 0) {
ctx.translate(size, 0);
ctx.scale(-1, 1);
}
ctx.drawImage(atlasImg, sx, sy, 32, 32, 0, 0, size, size);
for (const slot of ['neck', 'head', 'charm']) {
const id = petState.equipped?.[slot];
if (!id) continue;
const item = COSMETIC_CATALOG.find(c => c.id === id);
if (item) {
const [ax, ay] = anchors[slot];
ctx.drawImage(atlasImg, item.sx, item.sy, 32, 32, ax * scale, ay * scale, size, size);
}
}
ctx.restore();
return;
}
ctx.fillStyle = '#f8c37c';
ctx.fillRect(16, 18, 32, 30);
ctx.fillRect(16, 10, 8, 10);
ctx.fillRect(40, 10, 8, 10);
ctx.fillStyle = '#1b1f27';
ctx.fillRect(24, 28, 4, 6);
ctx.fillRect(36, 28, 4, 6);
ctx.fillStyle = '#f28b82';
ctx.fillRect(30, 36, 4, 3);
}
const desktopPetPlugin = {
id: 'desktop-pet',
manifest: {
name: 'Desktop Pet',
version: '0.2.0',
summary: 'Pixel companion patrolling the taskbar and cozy interactive SVG Mini Room.'
},
init(kernel) {
let moodResetTimer = null;
function scheduleMoodReturn(delayMs = 2400) {
if (moodResetTimer) clearTimeout(moodResetTimer);
moodResetTimer = setTimeout(() => {
moodResetTimer = null;
const s = kernel.getState();
if (s.pet.anim === 'happy' || s.pet.anim === 'eating' || s.pet.anim === 'jump') {
kernel.setPetPosition(s.pet.x, s.pet.dir, 'idle');
}
}, delayMs);
}
const unsubs = [
kernel.on('pet:interact', () => scheduleMoodReturn(2200)),
kernel.on('focus:complete', () => scheduleMoodReturn(3200)),
kernel.on('pet:cosmetic', () => scheduleMoodReturn(1800))
];
function dispose() {
if (moodResetTimer) clearTimeout(moodResetTimer);
for (const fn of unsubs) fn();
}
return { dispose };
}
};
const PRESET_EVENT_RULES = {
suite: [
{ stepId: 'snap', events: ['window:snap'] },
{ stepId: 'text', events: ['text:transform'] },
{ stepId: 'pet',  events: ['pet:interact', 'focus:start', 'focus:complete'] }
],
piewheel: [
{ stepId: 'open', events: ['piewheel:open'] },
{ stepId: 'snap', events: ['window:snap'] },
{ stepId: 'text', events: ['text:transform'] }
],
'desktop-pet': [
{ stepId: 'pet',   events: ['pet:interact'] },
{ stepId: 'focus', events: ['focus:start', 'focus:complete'] },
{ stepId: 'room',  events: ['pet:room', 'pet:cosmetic', 'pet:decor'] }
]
};
function getQuestSteps(state) {
const str = t(state.lang);
const list = str.quests[state.preset] || str.quests.suite;
return list.map(q => ({ ...q, done: state.completedSteps.includes(q.id) }));
}
function attachStoryboard(kernel, { onTelemetry } = {}) {
const notify = (name, detail = {}) => {
if (typeof onTelemetry === 'function') onTelemetry(name, detail);
};
let started = false;
let finishedPreset = '';
const unsub = kernel.on('*', ({ event }, state) => {
if (event === 'preset:change' || event === 'sandbox:reset') {
started = false;
finishedPreset = '';
return;
}
const rules = PRESET_EVENT_RULES[state.preset] || PRESET_EVENT_RULES.suite;
let newlyDone = false;
for (const rule of rules) {
if (rule.events.includes(event)) {
if (!started) {
started = true;
notify('tryme-start', { preset: state.preset });
}
if (kernel.markStepDone(rule.stepId)) {
newlyDone = true;
notify('tryme-step', { preset: state.preset, stepId: rule.stepId });
}
}
}
if (newlyDone) {
const latest = kernel.getState();
const allComplete = rules.every(r => latest.completedSteps.includes(r.stepId));
if (allComplete && finishedPreset !== latest.preset) {
finishedPreset = latest.preset;
notify('tryme-complete', { preset: latest.preset });
}
}
});
return { dispose: unsub };
}
let shellSeq = 0;
function esc(s) {
return String(s ?? '')
.replace(/&/g, '&amp;')
.replace(/</g, '&lt;')
.replace(/>/g, '&gt;')
.replace(/"/g, '&quot;');
}
function safeHref(raw) {
const s = String(raw || '').trim();
if (!s) return '#';
return /^(https?:\/\/|\/|#)/i.test(s) ? s : '#';
}
function isExternalHref(href) {
if (!/^https?:\/\//i.test(href)) return false;
try {
return typeof window !== 'undefined' && new URL(href, window.location.href).origin !== window.location.origin;
} catch {
return true;
}
}
function fmtClock(date) {
const hh = String(date.getHours()).padStart(2, '0');
const mm = String(date.getMinutes()).padStart(2, '0');
return `${hh}:${mm}`;
}
function fmtCountdown(sec) {
const n = Number(sec);
const s = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
const m = Math.floor(s / 60);
const r = s % 60;
return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}
function buildSectorPath(cx, cy, rIn, rOut, startDeg, endDeg) {
const a1 = (startDeg * Math.PI) / 180;
const a2 = (endDeg * Math.PI) / 180;
const x1 = (cx + rOut * Math.cos(a1)).toFixed(2);
const y1 = (cy + rOut * Math.sin(a1)).toFixed(2);
const x2 = (cx + rOut * Math.cos(a2)).toFixed(2);
const y2 = (cy + rOut * Math.sin(a2)).toFixed(2);
const x3 = (cx + rIn * Math.cos(a2)).toFixed(2);
const y3 = (cy + rIn * Math.sin(a2)).toFixed(2);
const x4 = (cx + rIn * Math.cos(a1)).toFixed(2);
const y4 = (cy + rIn * Math.sin(a1)).toFixed(2);
return `M${x1} ${y1} A${rOut} ${rOut} 0 0 1 ${x2} ${y2} L${x3} ${y3} A${rIn} ${rIn} 0 0 0 ${x4} ${y4} Z`;
}
function buildRoomSvg(placedDecor, sceneAriaLabel) {
const has = id => placedDecor.includes(id);
const lampSvg = has('lamp') ? `
    <g class="tm-room-decor tm-rd-lamp" data-room-decor="lamp">
      <polygon class="tm-r-lamp-glow" points="35,44 12,86 58,86"/>
      <rect class="tm-r-desk" x="14" y="64" width="44" height="22" rx="2"/>
      <rect class="tm-r-desk-top" x="12" y="62" width="48" height="4" rx="1.5"/>
      <path class="tm-r-lamp-arm" d="M28 62 L24 48 L34 42" fill="none" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
      <path class="tm-r-lamp-shade" d="M28 44 L42 44 L39 36 L31 36 Z"/>
      <rect class="tm-r-lamp-base" x="23" y="60" width="11" height="2.6" rx="1"/>
    </g>` : '';
const booksSvg = has('books') ? `
    <g class="tm-room-decor tm-rd-books" data-room-decor="books">
      <rect class="tm-r-shelf" x="72" y="45" width="54" height="4.5" rx="1.5"/>
      <rect class="tm-r-book tm-r-book-a" x="76" y="30" width="7" height="15" rx="1"/>
      <rect class="tm-r-book tm-r-book-b" x="85" y="27" width="8" height="18" rx="1"/>
      <rect class="tm-r-book tm-r-book-c" x="95" y="32" width="7" height="13" rx="1"/>
      <rect class="tm-r-book tm-r-book-d" x="104" y="29" width="9" height="16" rx="1"/>
      <rect class="tm-r-book tm-r-book-a" x="115" y="33" width="6" height="12" rx="1"/>
    </g>` : '';
const posterSvg = has('poster') ? `
    <g class="tm-room-decor tm-rd-poster" data-room-decor="poster">
      <rect class="tm-r-poster-frame" x="174" y="18" width="34" height="36" rx="3"/>
      <rect class="tm-r-poster-bg" x="177" y="21" width="28" height="30" rx="1.5"/>
      <ellipse class="tm-r-poster-ring" cx="191" cy="36" rx="10" ry="4.5" transform="rotate(-22 191 36)"/>
      <circle class="tm-r-poster-core" cx="191" cy="36" r="3.4"/>
      <circle class="tm-r-poster-star" cx="199" cy="28" r="1.4"/>
    </g>` : '';
const plantSvg = has('plant') ? `
    <g class="tm-room-decor tm-rd-plant" data-room-decor="plant">
      <path class="tm-r-leaf-a" d="M234 68 C228 54 218 52 222 65 C224 70 230 71 234 68 Z"/>
      <path class="tm-r-leaf-b" d="M235 67 C235 50 245 48 245 61 C245 67 240 69 235 67 Z"/>
      <path class="tm-r-leaf-c" d="M234 66 C230 48 238 44 239 58 C239 63 237 66 234 66 Z"/>
      <path class="tm-r-pot" d="M225 68 L244 68 L241 86 L228 86 Z"/>
      <rect class="tm-r-pot-rim" x="223" y="66" width="23" height="4" rx="1.5"/>
    </g>` : '';
return `<svg class="tm-room-svg" viewBox="0 0 264 118" role="img" aria-label="${esc(sceneAriaLabel)}">
    <rect class="tm-r-wall" x="0" y="0" width="264" height="86"/>
    <g class="tm-r-window" aria-hidden="true">
      <rect class="tm-r-win-sky" x="132" y="14" width="32" height="34" rx="3"/>
      <circle class="tm-r-win-moon" cx="154" cy="24" r="3.5"/>
      <circle class="tm-r-win-star" cx="141" cy="22" r="1.1"/>
      <circle class="tm-r-win-star" cx="146" cy="31" r="1"/>
      <line class="tm-r-win-bar" x1="148" y1="14" x2="148" y2="48"/>
      <line class="tm-r-win-bar" x1="132" y1="31" x2="164" y2="31"/>
      <rect class="tm-r-win-frame" x="132" y="14" width="32" height="34" rx="3" fill="none"/>
    </g>
    <rect class="tm-r-floor" x="0" y="86" width="264" height="32"/>
    <line class="tm-r-baseboard" x1="0" y1="86" x2="264" y2="86"/>
    <ellipse class="tm-r-rug" cx="132" cy="102" rx="58" ry="9"/>
    ${booksSvg}${posterSvg}${lampSvg}${plantSvg}
  </svg>`;
}
function mountDesktopShell(container, kernel, { piePlugin, downloads = {}, atlasUrl = '', onDownloadClick } = {}) {
if (!container) throw new Error('TRYME requires a valid mount container');
const uid = ++shellSeq;
const notesId = `tm-notes-input-${uid}`;
const winTitleId = id => `tm-win-title-${id}-${uid}`;
const root = document.createElement('div');
root.className = 'tm-root';
container.replaceChildren(root);
const atlasImg = new Image();
atlasImg.decoding = 'async';
atlasImg.onload = () => {
drawPetOnce();
drawRoomPetOnce();
};
if (atlasUrl) atlasImg.src = atlasUrl;
const prefersReducedMotion = () =>
typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
root.innerHTML = `
    <div class="tm-topbar" role="toolbar" aria-label="TRYME Controls">
      <div class="tm-presets" role="tablist" aria-label="Apps"></div>
      <div class="tm-top-actions">
        <button type="button" class="tm-btn tm-btn-accent" data-action="open-wheel">
          ${svgIcon('wheel')}<span></span>
        </button>
        <button type="button" class="tm-btn tm-btn-icon" data-action="toggle-theme" aria-label="Theme">
          ${svgIcon('sun')}
        </button>
        <button type="button" class="tm-btn tm-btn-icon" data-action="reset-sandbox" aria-label="Reset">
          ${svgIcon('reset')}
        </button>
      </div>
    </div>

    <div class="tm-layout">
      <section class="tm-stage-wrap">
        <div class="tm-desktop" tabindex="0" role="region" aria-label="Virtual Windows Desktop">
          <div class="tm-wallpaper" aria-hidden="true"></div>

          <!-- HUD Toast: thông báo ngắn ở cạnh trên -->
          <div class="tm-hud-toast" role="status" aria-live="polite" hidden></div>

          <p class="tm-mobile-hint"></p>

          <!-- Cửa sổ ứng dụng mẫu Windows 11 -->
          <div class="tm-windows">
            <article class="tm-win" data-win="notes" role="region" aria-labelledby="${winTitleId('notes')}">
              <header class="tm-win-bar" data-drag-win="notes">
                <span class="tm-win-title">${svgIcon('note')}<strong id="${winTitleId('notes')}" class="tm-win-title-text"></strong><span class="tm-pin-badge" hidden>PIN</span><span class="tm-win-state-badge" hidden></span></span>
                <div class="tm-win-controls">
                  <button type="button" class="tm-wc" data-win-act="snap-left" data-win="notes">${svgIcon('snapLeft')}</button>
                  <button type="button" class="tm-wc" data-win-act="snap-right" data-win="notes">${svgIcon('snapRight')}</button>
                  <button type="button" class="tm-wc" data-win-act="maximize" data-win="notes">${svgIcon('maximize')}</button>
                  <button type="button" class="tm-wc" data-win-act="pin" data-win="notes">${svgIcon('pin')}</button>
                </div>
              </header>
              <div class="tm-win-body">
                <label class="tm-sr-only tm-notes-label" for="${notesId}">Study Notes</label>
                <textarea id="${notesId}" class="tm-notes-area" rows="4" spellcheck="false"></textarea>
                <p class="tm-win-helper tm-notes-helper"></p>
                <div class="tm-quick-chips">
                  <button type="button" class="tm-chip" data-text-mode="upper"></button>
                  <button type="button" class="tm-chip" data-text-mode="lower"></button>
                  <button type="button" class="tm-chip" data-text-mode="ascii"></button>
                  <button type="button" class="tm-chip" data-text-mode="json"></button>
                </div>
              </div>
            </article>

            <article class="tm-win" data-win="code" role="region" aria-labelledby="${winTitleId('code')}">
              <header class="tm-win-bar" data-drag-win="code">
                <span class="tm-win-title">${svgIcon('code')}<strong id="${winTitleId('code')}" class="tm-win-title-text"></strong><span class="tm-pin-badge" hidden>PIN</span><span class="tm-win-state-badge" hidden></span></span>
                <div class="tm-win-controls">
                  <button type="button" class="tm-wc" data-win-act="snap-left" data-win="code">${svgIcon('snapLeft')}</button>
                  <button type="button" class="tm-wc" data-win-act="snap-right" data-win="code">${svgIcon('snapRight')}</button>
                  <button type="button" class="tm-wc" data-win-act="maximize" data-win="code">${svgIcon('maximize')}</button>
                  <button type="button" class="tm-wc" data-win-act="pin" data-win="code">${svgIcon('pin')}</button>
                </div>
              </header>
              <div class="tm-win-body">
                <p class="tm-win-helper tm-code-helper"></p>
                <div class="tm-snippet-list">
                  <div class="tm-snippet">
                    <code>--accent: <span class="tm-swatch-dot" data-swatch="#539bf5"></span>#539bf5;</code>
                    <button type="button" class="tm-mini-btn" data-copy="#539bf5">${svgIcon('copy')}<span>Copy</span></button>
                  </div>
                  <div class="tm-snippet">
                    <code>const total = (12+8)*3;</code>
                    <button type="button" class="tm-mini-btn" data-copy="(12+8)*3">${svgIcon('copy')}<span>Copy</span></button>
                  </div>
                  <div class="tm-snippet">
                    <code>// vocab: reschedule</code>
                    <button type="button" class="tm-mini-btn" data-copy="reschedule">${svgIcon('copy')}<span>Copy</span></button>
                  </div>
                </div>
              </div>
            </article>
          </div>

          <!-- Thẻ ghim SnapLens OCR nổi -->
          <aside class="tm-snap-card" hidden aria-live="polite"></aside>

          <!-- Phòng nhỏ của Desktop Pet -->
          <section class="tm-pet-room tm-room" hidden aria-label="Desktop Pet Mini Room"></section>

          <!-- Lớp phủ PieWheel SVG v0.2 8 cung quạt + tia vector + vòng phụ -->
          <div class="tm-wheel-layer" hidden>
            <div class="tm-wheel" role="menu" aria-label="PieWheel Radial Menu">
              <div class="tm-wheel-ring"></div>
              <svg class="tm-wheel-svg" viewBox="0 0 244 244" aria-hidden="true" focusable="false">
                <circle class="tm-wheel-svg-track" cx="122" cy="122" r="115"/>
                <g class="tm-wheel-wedges"></g>
                <g class="tm-wheel-ray-group" data-active="false">
                  <line class="tm-wheel-ray" x1="122" y1="122" x2="122" y2="122"/>
                  <circle class="tm-wheel-ray-dot" cx="122" cy="122" r="4"/>
                </g>
              </svg>
              <button type="button" class="tm-wheel-hub" role="menuitem" data-action="close-wheel">
                <span class="tm-wheel-hub-label">PieWheel</span>
                <small class="tm-wheel-hub-hint">ESC</small>
              </button>
              <div class="tm-wheel-slices"></div>
              <div class="tm-wheel-sub" hidden></div>
            </div>
          </div>

          <!-- Desktop Pet trên Taskbar -->
          <div class="tm-pet-anchor">
            <div class="tm-pet-dock" hidden></div>
            <button type="button" class="tm-pet-btn" data-action="toggle-pet-dock" aria-expanded="false">
              <canvas class="tm-pet-canvas" width="64" height="64"></canvas>
              <span class="tm-pet-coin-tag"></span>
            </button>
          </div>

          <!-- Windows 11 Taskbar -->
          <footer class="tm-taskbar" aria-label="Windows Taskbar">
            <div class="tm-tb-left">
              <span class="tm-tb-app-dot" title="TRYME"></span>
              <span class="tm-tb-hint"></span>
            </div>
            <div class="tm-tb-center">
              <button type="button" class="tm-tb-btn" data-focus-win="notes" aria-label="Notes">${svgIcon('note')}</button>
              <button type="button" class="tm-tb-btn" data-focus-win="code" aria-label="Code">${svgIcon('code')}</button>
              <button type="button" class="tm-tb-btn tm-tb-wheel" data-action="open-wheel" aria-label="PieWheel">${svgIcon('wheel')}</button>
              <button type="button" class="tm-tb-btn tm-tb-pet" data-action="toggle-pet-dock" aria-label="Desktop Pet">${svgIcon('heart')}</button>
            </div>
            <div class="tm-tb-tray">
              <button type="button" class="tm-tray-mic" data-action="toggle-mic" aria-pressed="false"></button>
              <time class="tm-tb-clock"></time>
            </div>
          </footer>
        </div>
      </section>

      <!-- Thanh dẫn dắt Storyboard + Thẻ chuyển đổi + CTA tải bản thật -->
      <aside class="tm-sidebar" aria-label="Interactive Guide">
        <div class="tm-guide-card">
          <div class="tm-guide-head">
            <span class="tm-guide-kicker">TRYME</span>
            <strong class="tm-guide-progress"></strong>
          </div>
          <p class="tm-guide-tagline"></p>
          <ol class="tm-quest-list"></ol>
          <div class="tm-complete-banner" hidden></div>
        </div>
        <section class="tm-compare-card" hidden aria-label="Compare Web vs Native"></section>
        <div class="tm-cta-card"></div>
      </aside>
    </div>

    <div class="tm-live-region tm-sr-only" role="status" aria-live="polite"></div>
  `;
const q = sel => root.querySelector(sel);
const qa = sel => root.querySelectorAll(sel);
const topbarEl = q('.tm-topbar');
const desktopEl = q('.tm-desktop');
const windowsEl = q('.tm-windows');
const sidebarEl = q('.tm-sidebar');
const presetsEl = q('.tm-presets');
const openWheelBtn = q('[data-action="open-wheel"]');
const tbWheelBtn = q('.tm-tb-wheel');
const tbPetBtn = q('.tm-tb-pet');
const themeBtn = q('[data-action="toggle-theme"]');
const resetBtn = q('[data-action="reset-sandbox"]');
const hudToastEl = q('.tm-hud-toast');
const mobileHintEl = q('.tm-mobile-hint');
const notesLabelEl = q('.tm-notes-label');
const notesInput = q(`#${notesId}`);
const snapCardEl = q('.tm-snap-card');
const petRoomEl = q('.tm-pet-room');
const wheelLayer = q('.tm-wheel-layer');
const wheelEl = q('.tm-wheel');
const wheelWedgesEl = q('.tm-wheel-wedges');
const wheelRayGroup = q('.tm-wheel-ray-group');
const wheelRayLine = q('.tm-wheel-ray');
const wheelRayDot = q('.tm-wheel-ray-dot');
const wheelHubBtn = q('.tm-wheel-hub');
const wheelSlicesEl = q('.tm-wheel-slices');
const wheelSubEl = q('.tm-wheel-sub');
const wheelHubLabel = q('.tm-wheel-hub-label');
const petAnchor = q('.tm-pet-anchor');
const petDockEl = q('.tm-pet-dock');
const petBtn = q('.tm-pet-btn');
const petCanvas = q('.tm-pet-canvas');
const petCtx = petCanvas.getContext('2d');
const petCoinTag = q('.tm-pet-coin-tag');
const trayMicBtn = q('.tm-tray-mic');
const clockEl = q('.tm-tb-clock');
const tbHintEl = q('.tm-tb-hint');
const guideProgressEl = q('.tm-guide-progress');
const guideTaglineEl = q('.tm-guide-tagline');
const questListEl = q('.tm-quest-list');
const completeBannerEl = q('.tm-complete-banner');
const compareCardEl = q('.tm-compare-card');
const ctaCardEl = q('.tm-cta-card');
const liveRegion = q('.tm-live-region');
qa('.tm-swatch-dot').forEach(dot => {
dot.style.setProperty('--swatch', dot.dataset.swatch || '#539bf5');
});
let petDockOpen = false;
let rightHoldActive = false;
let rightDownAt = 0;
let subHoverTimer = null;
let spaceHoldActive = false;
let spaceDownAt = 0;
let sliceDragActive = false;
let activeSubChoice = null;
let suppressNextWheelClick = false;
let suppressClickTimer = null;
let dragWinState = null;
let wheelReturnFocusEl = null;
let wheelWasOpen = false;
let lastSlicePointerType = 'mouse';
let petFrame = 0;
let petLastFrameAt = 0;
let petWalkX = kernel.getState().pet.x;
let petWalkDir = 1;
let petPatrolIdleUntil = 0;
let rafId = 0;
let roomPetCanvas = null;
let roomPetCtx = null;
let roomPetX = 48;
let roomPetDir = 1;
let roomPetFrame = 0;
let roomLastFrameAt = 0;
let roomPatrolIdleUntil = 0;
let roomRafId = 0;
let lastRoomKey = '';
let compareDismissedKey = '';
let compareRenderedKey = '';
let inViewport = true;
let lastLang = '';
let lastPreset = '';
let lastTheme = '';
let lastCtaKey = '';
let lastQuestKey = '';
const copyTimers = new Map();
const winEls = new Map(Array.from(qa('.tm-win'), el => [el.dataset.win, el]));
const tbWinBtns = new Map(Array.from(qa('[data-focus-win]'), el => [el.dataset.focusWin, el]));
function updatePetDockEdge() {
petDockEl.dataset.edge = petWalkX < 28 ? 'left' : petWalkX > 72 ? 'right' : 'center';
}
function drawPetOnce(st = kernel.getState()) {
if (!st.enabledApps['desktop-pet']) return;
petAnchor.style.setProperty('--pet-x', `${petWalkX.toFixed(1)}%`);
updatePetDockEdge();
renderPetSprite(petCtx, atlasImg, { ...st.pet, dir: petWalkDir }, petFrame);
}
function drawRoomPetOnce(st = kernel.getState(), animOverride = '') {
if (!roomPetCanvas || !roomPetCtx || !st.enabledApps['desktop-pet'] || !st.pet.roomOpen) return;
roomPetCanvas.style.setProperty('--room-pet-x', `${roomPetX.toFixed(1)}%`);
const anim = animOverride || st.pet.anim;
renderPetSprite(roomPetCtx, atlasImg, { ...st.pet, anim, dir: roomPetDir }, roomPetFrame);
}
function resetWheelRay() {
if (!wheelRayLine || !wheelRayDot || !wheelRayGroup) return;
wheelRayLine.setAttribute('x2', '122');
wheelRayLine.setAttribute('y2', '122');
wheelRayDot.setAttribute('cx', '122');
wheelRayDot.setAttribute('cy', '122');
wheelRayGroup.dataset.active = 'false';
}
function updateWheelRayToClient(clientX, clientY) {
if (!wheelRayLine || !wheelRayDot || !wheelRayGroup) return;
const rect = wheelEl.getBoundingClientRect();
if (!rect.width || !rect.height) return;
const vx = ((clientX - rect.left) / rect.width) * 244;
const vy = ((clientY - rect.top) / rect.height) * 244;
const dx = vx - 122;
const dy = vy - 122;
const dist = Math.hypot(dx, dy);
if (dist < 12) {
resetWheelRay();
return;
}
const len = Math.min(dist, 114);
const tx = 122 + (dx / dist) * len;
const ty = 122 + (dy / dist) * len;
wheelRayLine.setAttribute('x2', tx.toFixed(1));
wheelRayLine.setAttribute('y2', ty.toFixed(1));
wheelRayDot.setAttribute('cx', tx.toFixed(1));
wheelRayDot.setAttribute('cy', ty.toFixed(1));
wheelRayGroup.dataset.active = 'true';
}
function updateWheelRayToSlice(idx) {
if (!wheelRayLine || !wheelRayDot || !wheelRayGroup) return;
if (idx < 0 || idx >= PIE_SLICES.length) {
resetWheelRay();
return;
}
const rad = (PIE_SLICES[idx].angleDeg * Math.PI) / 180;
const len = 86;
const tx = 122 + Math.cos(rad) * len;
const ty = 122 + Math.sin(rad) * len;
wheelRayLine.setAttribute('x2', tx.toFixed(1));
wheelRayLine.setAttribute('y2', ty.toFixed(1));
wheelRayDot.setAttribute('cx', tx.toFixed(1));
wheelRayDot.setAttribute('cy', ty.toFixed(1));
wheelRayGroup.dataset.active = 'true';
}
function syncSubChipHighlight() {
wheelSubEl.querySelectorAll('.tm-sub-chip').forEach(btn => {
const lit = Boolean(
activeSubChoice &&
btn.dataset.subSlice === activeSubChoice.sliceId &&
Number(btn.dataset.subIdx) === activeSubChoice.subIdx
);
btn.classList.toggle('is-lit', lit);
});
}
function buildWheelDom(lang) {
const str = t(lang);
if (wheelWedgesEl) {
wheelWedgesEl.innerHTML = PIE_SLICES.map((sl, idx) => {
const d = buildSectorPath(122, 122, 42, 114, sl.angleDeg - 21.1, sl.angleDeg + 21.1);
return `<path class="tm-wheel-wedge tm-wedge-${sl.accent}" data-wedge-idx="${idx}" data-wedge-id="${sl.id}" d="${d}"/>`;
}).join('');
}
wheelSlicesEl.innerHTML = PIE_SLICES.map((sl, idx) => {
const meta = str.slices[sl.id];
return `<button type="button" class="tm-slice tm-slice-${sl.accent}" role="menuitem" data-slice-idx="${idx}" data-slice-id="${sl.id}">
        ${svgIcon(sl.icon)}
        <span>${esc(meta.short)}</span>
      </button>`;
}).join('');
qa('.tm-slice').forEach((btn, idx) => {
const rad = (PIE_SLICES[idx].angleDeg * Math.PI) / 180;
const radius = 86;
btn.style.setProperty('--sx', `${Math.round(Math.cos(rad) * radius)}px`);
btn.style.setProperty('--sy', `${Math.round(Math.sin(rad) * radius)}px`);
});
}
function renderSubChips(state) {
const idx = state.wheel.activeSlice;
if (idx < 0 || !state.wheel.subOpen) {
wheelSubEl.hidden = true;
activeSubChoice = null;
return;
}
const sl = PIE_SLICES[idx];
const meta = t(state.lang).slices[sl.id];
const isTopHalf = Math.sin((sl.angleDeg * Math.PI) / 180) < -0.1;
wheelSubEl.dataset.pos = isTopHalf ? 'top' : 'bottom';
wheelSubEl.hidden = false;
wheelSubEl.innerHTML = meta.sub.map((label, subIdx) =>
`<button type="button" class="tm-sub-chip" role="menuitem" data-sub-slice="${sl.id}" data-sub-idx="${subIdx}">${esc(label)}</button>`
).join('');
syncSubChipHighlight();
}
function renderPresets(state) {
if (lastLang === state.lang && lastPreset === state.preset && presetsEl.childElementCount) return;
const str = t(state.lang);
const keys = ['suite', 'piewheel', 'desktop-pet'];
presetsEl.innerHTML = keys.map(k => {
const active = state.preset === k;
return `<button type="button" role="tab" class="tm-preset-tab${active ? ' is-active' : ''}" aria-selected="${active}" data-preset="${k}">${esc(str.apps[k].label)}</button>`;
}).join('');
}
function renderHudToast(state) {
const toast = state.hud.toast;
hudToastEl.hidden = !toast;
if (toast) {
hudToastEl.dataset.kind = toast.kind || 'info';
hudToastEl.textContent = toast.message;
}
}
function updateWindowStateBadge(el, w, str) {
const stateBadge = el.querySelector('.tm-win-state-badge');
if (!stateBadge) return;
const parts = [];
if (w.snap && w.snap !== 'normal' && str.controls.snapBadges?.[w.snap]) {
parts.push(str.controls.snapBadges[w.snap]);
}
if (w.opacity < 100) parts.push(`${w.opacity}%`);
if (parts.length) {
stateBadge.hidden = false;
stateBadge.textContent = parts.join(' · ');
} else {
stateBadge.hidden = true;
}
}
function renderWindows(state) {
const str = t(state.lang);
for (const [id, el] of winEls) {
const w = state.windows[id];
if (!w) continue;
el.classList.toggle('is-active', state.activeWindow === id);
el.classList.toggle('is-pinned', w.pinned);
el.dataset.snap = w.snap;
el.style.setProperty('--wx', `${w.x}%`);
el.style.setProperty('--wy', `${w.y}%`);
el.style.setProperty('--ww', `${w.w}%`);
el.style.setProperty('--wh', `${w.h}%`);
el.style.setProperty('--wz', String(w.pinned ? w.z + 40 : w.z));
el.style.setProperty('--wop', String(w.opacity / 100));
const titleEl = el.querySelector('.tm-win-title-text');
if (titleEl) titleEl.textContent = str.windows[id].title;
const pinBadge = el.querySelector('.tm-pin-badge');
if (pinBadge) pinBadge.hidden = !w.pinned;
updateWindowStateBadge(el, w, str);
el.querySelectorAll('.tm-wc').forEach(btn => {
const act = btn.dataset.winAct;
const map = {
'snap-left': str.controls.snapLeft,
'snap-right': str.controls.snapRight,
maximize: str.controls.maximize,
pin: w.pinned ? str.controls.unpin : str.controls.pin
};
if (map[act]) {
btn.setAttribute('aria-label', map[act]);
btn.setAttribute('title', map[act]);
}
if (act === 'pin') btn.setAttribute('aria-pressed', String(w.pinned));
});
}
if (document.activeElement !== notesInput && notesInput.value !== state.windows.notes.text) {
notesInput.value = state.windows.notes.text;
}
q('.tm-notes-helper').textContent = str.windows.notes.helper;
q('.tm-code-helper').textContent = str.windows.code.helper;
for (const [id, btn] of tbWinBtns) {
btn.classList.toggle('is-active', id === state.activeWindow);
btn.setAttribute('aria-label', str.windows[id].title);
btn.setAttribute('title', str.windows[id].title);
}
if (state.snapCard) {
snapCardEl.hidden = false;
snapCardEl.innerHTML = `
        <div class="tm-snap-head"><strong>${svgIcon('lens')}${esc(state.snapCard.title)}</strong>
        <button type="button" class="tm-mini-btn" data-action="dismiss-snap">${esc(str.controls.close)}</button></div>
        <p>${esc(state.snapCard.body)}</p>`;
} else {
snapCardEl.hidden = true;
}
}
function renderPetUi(state) {
const str = t(state.lang);
const enabled = state.enabledApps['desktop-pet'];
petAnchor.hidden = !enabled;
petRoomEl.hidden = !enabled || !state.pet.roomOpen;
if (!enabled) return;
petCoinTag.textContent = `${state.pet.coins} ${str.controls.coins}`;
petBtn.setAttribute('aria-label', `${str.pet.name} (${state.pet.coins} ${str.controls.coins})`);
petBtn.setAttribute('aria-expanded', String(petDockOpen));
updatePetDockEdge();
petDockEl.hidden = !petDockOpen;
if (petDockOpen) {
const focusLabel = state.focus.active
? `${str.controls.focusRunning} ${fmtCountdown(state.focus.remainingSec)}`
: str.controls.focusButton;
petDockEl.innerHTML = `
        <div class="tm-pet-dock-head">
          <strong>${esc(str.pet.name)}</strong>
          <span>${state.pet.coins} ${esc(str.controls.coins)}</span>
        </div>
        <div class="tm-pet-actions">
          <button type="button" class="tm-mini-btn" data-pet-act="pet">${svgIcon('heart')}<span>${esc(str.controls.petButton)}</span></button>
          <button type="button" class="tm-mini-btn" data-pet-act="feed">${svgIcon('spark')}<span>${esc(str.controls.feedButton)}</span></button>
          <button type="button" class="tm-mini-btn tm-mini-accent" data-pet-act="focus" ${state.focus.active ? 'disabled' : ''}>${svgIcon('clock')}<span>${esc(focusLabel)}</span></button>
          <button type="button" class="tm-mini-btn" data-pet-act="room">${svgIcon('home')}<span>${esc(str.controls.roomButton)}</span></button>
        </div>`;
}
if (state.pet.roomOpen) {
const roomKey = [
state.lang,
state.pet.coins,
state.pet.placedDecor.join(','),
state.pet.unlockedDecor.join(','),
state.pet.unlockedCosmetics.join(','),
state.pet.equipped.head || '',
state.pet.equipped.neck || '',
state.pet.equipped.charm || '',
state.pet.diary.length
].join('|');
if (roomKey !== lastRoomKey || !petRoomEl.childElementCount) {
lastRoomKey = roomKey;
const placedNames = state.pet.placedDecor.map(id => str.pet.decors[id] || id).join(', ');
const sceneAria = str.pet.roomSceneLabel(placedNames);
const cosmeticBtns = COSMETIC_CATALOG.map(c => {
const unlocked = state.pet.unlockedCosmetics.includes(c.id);
const equipped = state.pet.equipped[c.slot] === c.id;
const label = str.pet.cosmetics[c.id] || c.id;
const suffix = equipped ? ' ✓' : unlocked ? '' : ` (${c.price} ${str.controls.coins})`;
return `<button type="button" class="tm-chip${equipped ? ' tm-chip-primary' : ''}" aria-pressed="${equipped}" data-cosmetic="${c.id}">${esc(label + suffix)}</button>`;
}).join('');
const decorBtns = DECOR_CATALOG.map(d => {
const unlocked = state.pet.unlockedDecor.includes(d.id);
const placed = state.pet.placedDecor.includes(d.id);
const label = str.pet.decors[d.id] || d.id;
const suffix = placed ? ' ✓' : unlocked ? '' : ` (${d.price} ${str.controls.coins})`;
return `<button type="button" class="tm-chip${placed ? ' tm-chip-primary' : ''}" aria-pressed="${placed}" data-decor="${d.id}">${esc(label + suffix)}</button>`;
}).join('');
const diaryItems = state.pet.diary.length
? `<ul class="tm-room-diary">${state.pet.diary.slice(0, 4).map(d => `<li><span>${esc(d.label || d.at || str.pet.name)}</span><strong>+${d.coins ?? d.reward ?? 10} ${esc(str.controls.coins)}</strong></li>`).join('')}</ul>`
: `<small class="tm-room-diary-empty">${esc(str.pet.diaryEmpty)}</small>`;
petRoomEl.innerHTML = `
          <div class="tm-room-head">
            <strong>${svgIcon('home')}${esc(str.pet.roomTitle)}</strong>
            <span class="tm-room-coins">${state.pet.coins} ${esc(str.controls.coins)}</span>
            <button type="button" class="tm-mini-btn" data-action="close-room">${esc(str.controls.close)}</button>
          </div>
          <div class="tm-room-stage">
            ${buildRoomSvg(state.pet.placedDecor, sceneAria)}
            <canvas class="tm-room-pet-canvas" width="64" height="64" aria-hidden="true"></canvas>
          </div>
          <div class="tm-room-group"><small>${state.lang === 'en' ? 'Cosmetics' : 'Phụ kiện trên người'}</small><div class="tm-quick-chips">${cosmeticBtns}</div></div>
          <div class="tm-room-group"><small>${state.lang === 'en' ? 'Room Decor' : 'Trang trí phòng'}</small><div class="tm-quick-chips">${decorBtns}</div></div>
          <div class="tm-room-group"><small>${esc(str.pet.diaryTitle)}</small>${diaryItems}</div>`;
roomPetCanvas = petRoomEl.querySelector('.tm-room-pet-canvas');
roomPetCtx = roomPetCanvas ? roomPetCanvas.getContext('2d') : null;
}
drawRoomPetOnce(state);
} else {
roomPetCanvas = null;
roomPetCtx = null;
lastRoomKey = '';
}
syncRoomLoop();
if (prefersReducedMotion()) drawPetOnce(state);
}
function renderWheel(state) {
const str = t(state.lang);
const enabled = state.enabledApps.piewheel;
const isOpen = Boolean(enabled && state.wheel.open);
openWheelBtn.hidden = !enabled;
tbWheelBtn.hidden = !enabled;
wheelLayer.hidden = !isOpen;
if (!isOpen) {
activeSubChoice = null;
sliceDragActive = false;
resetWheelRay();
if (wheelWasOpen) {
wheelWasOpen = false;
if (wheelReturnFocusEl && document.contains(wheelReturnFocusEl) && (wheelLayer.contains(document.activeElement) || document.activeElement === document.body)) {
wheelReturnFocusEl.focus({ preventScroll: true });
}
wheelReturnFocusEl = null;
}
return;
}
if (!wheelWasOpen) {
wheelWasOpen = true;
resetWheelRay();
wheelReturnFocusEl = document.activeElement instanceof HTMLElement ? document.activeElement : desktopEl;
if (!rightHoldActive) wheelHubBtn.focus({ preventScroll: true });
}
const w = desktopEl.clientWidth;
const h = desktopEl.clientHeight;
if (w >= 768 && h > 0) {
const rawX = (state.wheel.x / 100) * w;
const rawY = (state.wheel.y / 100) * h;
const padX = Math.min(152, w / 2);
const padTop = Math.min(168, h / 2);
const padBottom = Math.min(186, h / 2);
const cx = Math.max(padX, Math.min(w - padX, rawX));
const cy = Math.max(padTop, Math.min(h - padBottom, rawY));
wheelEl.style.setProperty('--px', `${Math.round(cx)}px`);
wheelEl.style.setProperty('--py', `${Math.round(cy)}px`);
} else {
wheelEl.style.setProperty('--px', '50%');
wheelEl.style.setProperty('--py', '50%');
}
const activeIdx = state.wheel.activeSlice;
qa('.tm-slice').forEach((btn, idx) => {
btn.classList.toggle('is-lit', idx === activeIdx);
});
qa('.tm-wheel-wedge').forEach((wedge, idx) => {
wedge.classList.toggle('is-lit', idx === activeIdx);
});
wheelHubLabel.textContent = activeIdx >= 0 ? str.slices[PIE_SLICES[activeIdx].id].label : 'PieWheel';
renderSubChips(state);
}
function renderSidebar(state) {
const str = t(state.lang);
const steps = getQuestSteps(state);
const doneCount = steps.filter(s => s.done).length;
const allDone = doneCount === steps.length && steps.length > 0;
const questKey = `${state.lang}|${state.preset}|${state.completedSteps.join(',')}`;
if (questKey !== lastQuestKey) {
lastQuestKey = questKey;
guideProgressEl.textContent = str.controls.stepProgress(doneCount, steps.length);
guideTaglineEl.textContent = str.apps[state.preset]?.tagline || str.suiteDesc;
questListEl.innerHTML = steps.map((s, idx) => `
      <li class="tm-quest-item${s.done ? ' is-done' : ''}">
        <span class="tm-quest-num">${s.done ? svgIcon('check') : idx + 1}</span>
        <div>
          <strong>${esc(s.title)}</strong>
          <p>${esc(s.hint)}</p>
        </div>
      </li>`).join('');
completeBannerEl.hidden = !allDone;
if (allDone) {
completeBannerEl.innerHTML = `<strong>${esc(str.controls.allDoneTitle)}</strong><p>${esc(str.controls.allDoneBody)}</p>`;
}
}
const completeKey = `${state.preset}|${doneCount}`;
const showCompare = allDone && compareDismissedKey !== completeKey;
compareCardEl.hidden = !showCompare;
if (showCompare) {
const renderKey = `${state.lang}|${completeKey}`;
if (renderKey !== compareRenderedKey) {
compareRenderedKey = renderKey;
const cmp = str.compare;
const primarySlug = state.preset === 'suite'
? (['piewheel', 'desktop-pet'].find(k => downloads[k]?.downloadUrl) || 'piewheel')
: state.preset;
const info = downloads[primarySlug] || {};
const href = safeHref(info.downloadUrl || info.pageUrl || info.repoUrl || '#');
const isExternal = isExternalHref(href);
const ctaText = info.downloadUrl ? cmp.ctaDownload : cmp.ctaRepo;
compareCardEl.setAttribute('aria-label', cmp.ariaLabel);
compareCardEl.innerHTML = `
          <div class="tm-compare-head">
            <strong>${esc(cmp.title)}</strong>
            <button type="button" class="tm-mini-btn tm-compare-close" data-action="dismiss-compare" aria-label="${esc(str.controls.close)}">${svgIcon('close')}</button>
          </div>
          <div class="tm-compare-grid">
            <div class="tm-compare-col is-web">
              <strong>${esc(cmp.webTitle)}</strong>
              <small>${esc(cmp.webSub)}</small>
              <ul>${cmp.webPoints.map(p => `<li>${esc(p)}</li>`).join('')}</ul>
            </div>
            <div class="tm-compare-col is-native">
              <strong>${esc(cmp.nativeTitle)}</strong>
              <small>${esc(cmp.nativeSub)}</small>
              <ul>${cmp.nativePoints.map(p => `<li>${esc(p)}</li>`).join('')}</ul>
            </div>
          </div>
          <a class="tm-cta-link tm-compare-cta" href="${esc(href)}" data-tryme-dl="${esc(primarySlug)}"${isExternal ? ' target="_blank" rel="noopener noreferrer"' : ''}>
            ${svgIcon(info.downloadUrl ? 'download' : 'chevronRight')}<span>${esc(ctaText)}</span>
          </a>`;
}
}
const ctaKey = `${state.lang}|${state.preset}`;
if (ctaKey !== lastCtaKey) {
lastCtaKey = ctaKey;
const cardKeys = state.preset === 'suite' ? ['piewheel', 'desktop-pet'] : [state.preset];
const itemsHtml = cardKeys.map(slug => {
const info = downloads[slug] || {};
const name = info.name || str.apps[slug]?.short || slug;
const version = info.version ? `v${String(info.version).replace(/^v/i, '')}` : '';
const href = safeHref(info.downloadUrl || info.pageUrl || info.repoUrl || '#');
const isExternal = isExternalHref(href);
const btnText = info.downloadUrl ? str.controls.downloadReal : str.controls.viewRepo;
return `
        <div class="tm-dl-item">
          <div>
            <strong>${esc(name)}${version ? ` <small>${esc(version)}</small>` : ''}</strong>
            ${info.note ? `<p>${esc(info.note)}</p>` : ''}
          </div>
          <a class="tm-cta-link" href="${esc(href)}" data-tryme-dl="${esc(slug)}"${isExternal ? ' target="_blank" rel="noopener noreferrer"' : ''}>
            ${svgIcon(info.downloadUrl ? 'download' : 'chevronRight')}<span>${esc(btnText)}</span>
          </a>
        </div>`;
}).join('');
ctaCardEl.innerHTML = itemsHtml;
}
}
function renderChrome(state) {
const str = t(state.lang);
root.dataset.theme = state.theme;
root.dataset.preset = state.preset;
tbWheelBtn.hidden = !state.enabledApps.piewheel;
tbPetBtn.hidden = !state.enabledApps['desktop-pet'];
if (lastLang !== state.lang || lastTheme !== state.theme) {
themeBtn.innerHTML = svgIcon(state.theme === 'dark' ? 'sun' : 'moon');
themeBtn.setAttribute('aria-label', str.controls.toggleTheme);
themeBtn.setAttribute('title', str.controls.toggleTheme);
}
if (lastLang !== state.lang) {
topbarEl.setAttribute('aria-label', str.controls.controlsToolbar);
presetsEl.setAttribute('aria-label', str.controls.appsTabs);
desktopEl.setAttribute('aria-label', str.controls.desktopRegion);
sidebarEl.setAttribute('aria-label', str.controls.guideSidebar);
notesLabelEl.textContent = str.controls.notesLabel;
openWheelBtn.querySelector('span').textContent = str.controls.openWheel;
openWheelBtn.setAttribute('title', str.controls.openWheelHint);
resetBtn.setAttribute('aria-label', str.controls.resetSandbox);
resetBtn.setAttribute('title', str.controls.resetSandbox);
mobileHintEl.textContent = str.controls.mobileHint;
const modeKeys = ['upper', 'lower', 'ascii', 'json'];
qa('[data-text-mode]').forEach(btn => {
const i = modeKeys.indexOf(btn.dataset.textMode);
if (i >= 0 && str.controls.textModes?.[i]) btn.textContent = str.controls.textModes[i];
});
qa('.tm-snippet [data-copy] span').forEach(sp => {
if (!copyTimers.has(sp.parentElement)) sp.textContent = str.controls.copy;
});
buildWheelDom(state.lang);
}
trayMicBtn.innerHTML = svgIcon(state.mic.muted ? 'micOff' : 'mic');
trayMicBtn.setAttribute('aria-label', state.mic.muted ? str.controls.micOff : str.controls.micOn);
trayMicBtn.setAttribute('aria-pressed', String(state.mic.muted));
trayMicBtn.classList.toggle('is-muted', state.mic.muted);
tbHintEl.textContent = state.enabledApps.piewheel ? str.controls.openWheelHint : (str.apps[state.preset]?.tagline || str.suiteDesc);
}
function renderAll() {
const state = kernel.getState();
renderChrome(state);
renderPresets(state);
renderHudToast(state);
renderWindows(state);
renderPetUi(state);
renderWheel(state);
renderSidebar(state);
lastLang = state.lang;
lastPreset = state.preset;
lastTheme = state.theme;
}
clockEl.textContent = fmtClock(new Date());
renderAll();
const secInterval = setInterval(() => {
if (document.hidden) return;
clockEl.textContent = fmtClock(new Date());
const st = kernel.getState();
if (st.focus.active) kernel.tickFocus();
}, 1000);
function stopPetLoop() {
if (rafId) {
cancelAnimationFrame(rafId);
rafId = 0;
}
}
function stopRoomLoop() {
if (roomRafId) {
cancelAnimationFrame(roomRafId);
roomRafId = 0;
}
}
function shouldRunPetLoop() {
return !prefersReducedMotion() && !document.hidden && inViewport && kernel.getState().enabledApps['desktop-pet'];
}
function shouldRunRoomLoop() {
const st = kernel.getState();
return Boolean(
st.enabledApps['desktop-pet'] &&
st.pet.roomOpen &&
!prefersReducedMotion() &&
!document.hidden &&
inViewport &&
roomPetCtx
);
}
function animatePet(now) {
if (!shouldRunPetLoop()) { rafId = 0; return; }
rafId = requestAnimationFrame(animatePet);
const st = kernel.getState();
const animSpec = PET_ANIMATIONS[st.pet.anim] || PET_ANIMATIONS.idle;
if (now - petLastFrameAt >= animSpec.durationMs) {
petLastFrameAt = now;
petFrame = (petFrame + 1) % 24;
const isMobile = desktopEl.clientWidth > 0 && desktopEl.clientWidth < 768;
if (!isMobile && !petDockOpen && !st.pet.roomOpen && !st.focus.active && (st.pet.anim === 'idle' || st.pet.anim === 'walk')) {
if (now > petPatrolIdleUntil) {
petWalkX += petWalkDir * 0.55;
if (petWalkX > 82) { petWalkX = 82; petWalkDir = -1; petPatrolIdleUntil = now + 2200; }
if (petWalkX < 18) { petWalkX = 18; petWalkDir = 1; petPatrolIdleUntil = now + 2200; }
petAnchor.style.setProperty('--pet-x', `${petWalkX.toFixed(1)}%`);
updatePetDockEdge();
renderPetSprite(petCtx, atlasImg, { ...st.pet, anim: 'walk', dir: petWalkDir }, petFrame);
return;
}
}
drawPetOnce(st);
}
}
function animateRoomPet(now) {
if (!shouldRunRoomLoop()) { roomRafId = 0; return; }
roomRafId = requestAnimationFrame(animateRoomPet);
const st = kernel.getState();
const stepMs = now > roomPatrolIdleUntil ? 115 : 220;
if (now - roomLastFrameAt >= stepMs) {
roomLastFrameAt = now;
roomPetFrame = (roomPetFrame + 1) % 24;
if (now > roomPatrolIdleUntil) {
roomPetX += roomPetDir * 1.45;
if (roomPetX > 80) { roomPetX = 80; roomPetDir = -1; roomPatrolIdleUntil = now + 1500; }
if (roomPetX < 20) { roomPetX = 20; roomPetDir = 1; roomPatrolIdleUntil = now + 1500; }
drawRoomPetOnce(st, 'walk');
} else {
drawRoomPetOnce(st, st.pet.anim === 'happy' || st.pet.anim === 'eating' ? st.pet.anim : 'idle');
}
}
}
function syncPetLoop() {
if (shouldRunPetLoop()) {
if (!rafId) rafId = requestAnimationFrame(animatePet);
} else {
stopPetLoop();
drawPetOnce();
}
}
function syncRoomLoop() {
if (shouldRunRoomLoop()) {
if (!roomRafId) roomRafId = requestAnimationFrame(animateRoomPet);
} else {
stopRoomLoop();
drawRoomPetOnce();
}
}
drawPetOnce();
const onVisChange = () => {
syncPetLoop();
syncRoomLoop();
};
document.addEventListener('visibilitychange', onVisChange);
let io = null;
if (typeof IntersectionObserver !== 'undefined') {
io = new IntersectionObserver(entries => {
inViewport = Boolean(entries[0]?.isIntersecting);
syncPetLoop();
syncRoomLoop();
}, { threshold: 0.01 });
io.observe(desktopEl);
}
syncPetLoop();
syncRoomLoop();
function toDesktopPct(clientX, clientY) {
const rect = desktopEl.getBoundingClientRect();
return {
x: ((clientX - rect.left) / Math.max(1, rect.width)) * 100,
y: ((clientY - rect.top) / Math.max(1, rect.height)) * 100
};
}
function toWindowsPct(clientX, clientY) {
const rect = windowsEl.getBoundingClientRect();
return {
x: ((clientX - rect.left) / Math.max(1, rect.width)) * 100,
y: ((clientY - rect.top) / Math.max(1, rect.height)) * 100
};
}
function clearDragState() {
if (!dragWinState) return;
dragWinState.el.classList.remove('is-dragging');
try { dragWinState.bar.releasePointerCapture?.(dragWinState.pointerId); } catch {}
dragWinState = null;
}
function hitTestSubChip(clientX, clientY) {
if (wheelSubEl.hidden) return null;
const chips = wheelSubEl.querySelectorAll('.tm-sub-chip');
for (const chip of chips) {
const r = chip.getBoundingClientRect();
if (clientX >= r.left - 3 && clientX <= r.right + 3 && clientY >= r.top - 3 && clientY <= r.bottom + 3) {
return { sliceId: chip.dataset.subSlice, subIdx: Number(chip.dataset.subIdx) || 0 };
}
}
return null;
}
function isPointInSubZone(clientX, clientY) {
if (wheelSubEl.hidden) return false;
const r = wheelSubEl.getBoundingClientRect();
return clientX >= r.left - 14 && clientX <= r.right + 14 && clientY >= r.top - 14 && clientY <= r.bottom + 14;
}
function updateWheelPointer(clientX, clientY, { allowDragThrough = false } = {}) {
updateWheelRayToClient(clientX, clientY);
const st = kernel.getState();
const subHit = hitTestSubChip(clientX, clientY);
if (subHit) {
activeSubChoice = subHit;
syncSubChipHighlight();
return;
}
if (isPointInSubZone(clientX, clientY)) {
if (activeSubChoice) {
activeSubChoice = null;
syncSubChipHighlight();
}
return;
}
const rect = wheelEl.getBoundingClientRect();
const cx = rect.left + rect.width / 2;
const cy = rect.top + rect.height / 2;
const dx = clientX - cx;
const dy = clientY - cy;
const dist = Math.hypot(dx, dy);
if (st.wheel.subOpen && !wheelSubEl.hidden && st.wheel.activeSlice >= 0) {
const sr = wheelSubEl.getBoundingClientRect();
const activeBtn = wheelSlicesEl.querySelector(`.tm-slice[data-slice-idx="${st.wheel.activeSlice}"]`);
const br = activeBtn ? activeBtn.getBoundingClientRect() : null;
const sx = br ? (br.left + br.width / 2) : cx;
const sy = br ? (br.top + br.height / 2) : cy;
const isTopSub = wheelSubEl.dataset.pos === 'top';
const edgeY = isTopSub ? sr.bottom : sr.top;
const spanY = edgeY - sy;
const inYCorridor = isTopSub
? (clientY <= sy + 24 && clientY >= sr.top - 14)
: (clientY >= sy - 24 && clientY <= sr.bottom + 14);
if (inYCorridor) {
const t = Math.abs(spanY) > 1 ? Math.max(0, Math.min(1, (clientY - sy) / spanY)) : 1;
const leftBound = (sx - 36) + ((sr.left - 18) - (sx - 36)) * t;
const rightBound = (sx + 36) + ((sr.right + 18) - (sx + 36)) * t;
if (clientX >= Math.min(leftBound, sr.left - 18) && clientX <= Math.max(rightBound, sr.right + 18)) {
if (activeSubChoice) {
activeSubChoice = null;
syncSubChipHighlight();
}
return;
}
}
}
if (activeSubChoice) {
activeSubChoice = null;
syncSubChipHighlight();
}
const idx = resolveSliceFromDelta(dx, dy, 24);
const prev = st.wheel.activeSlice;
if (idx !== prev) {
if (subHoverTimer) { clearTimeout(subHoverTimer); subHoverTimer = null; }
const openSubNow = allowDragThrough && idx >= 0 && dist > rect.width * 0.34;
piePlugin.setHover(idx, openSubNow);
if (idx >= 0 && !openSubNow) {
subHoverTimer = setTimeout(() => {
subHoverTimer = null;
if (kernel.getState().wheel.open && kernel.getState().wheel.activeSlice === idx) {
piePlugin.setHover(idx, true);
}
}, 160);
}
} else if (allowDragThrough && idx >= 0 && !st.wheel.subOpen && dist > rect.width * 0.34) {
if (subHoverTimer) { clearTimeout(subHoverTimer); subHoverTimer = null; }
piePlugin.setHover(idx, true);
}
}
const onContextMenu = e => {
if (!kernel.getState().enabledApps.piewheel) return;
if (e.target.closest('input, textarea, .tm-pet-anchor, .tm-pet-room, .tm-snap-card, .tm-taskbar')) return;
e.preventDefault();
};
const onPointerDown = e => {
if (e.target.closest('.tm-sel-pop')) {
e.preventDefault();
return;
}
const sliceBtn = e.target.closest('.tm-slice');
if (sliceBtn) {
lastSlicePointerType = e.pointerType || 'mouse';
if (e.button === 0 && lastSlicePointerType !== 'touch' && kernel.getState().wheel.open) {
const idx = Number(sliceBtn.dataset.sliceIdx);
sliceDragActive = true;
activeSubChoice = null;
if (subHoverTimer) { clearTimeout(subHoverTimer); subHoverTimer = null; }
piePlugin.setHover(idx, true);
updateWheelRayToClient(e.clientX, e.clientY);
return;
}
}
if (
e.button === 2 &&
kernel.getState().enabledApps.piewheel &&
desktopEl.contains(e.target) &&
!e.target.closest('input, textarea, button, a, .tm-pet-anchor, .tm-pet-room, .tm-snap-card, .tm-taskbar')
) {
e.preventDefault();
rightHoldActive = true;
rightDownAt = performance.now();
activeSubChoice = null;
const { x, y } = toDesktopPct(e.clientX, e.clientY);
piePlugin.openAt(x, y);
return;
}
const dragBar = e.target.closest('[data-drag-win]');
if (dragBar && e.button === 0 && !e.target.closest('button') && desktopEl.clientWidth >= 768) {
const id = dragBar.dataset.dragWin;
kernel.focusWindow(id);
const win = kernel.getState().windows[id];
const winEl = winEls.get(id);
const start = toWindowsPct(e.clientX, e.clientY);
const offsetX = win.snap === 'max' ? Math.min(23, Math.max(4, start.x - win.x)) : start.x - win.x;
const offsetY = win.snap === 'max' ? Math.min(8, Math.max(2, start.y - win.y)) : start.y - win.y;
if (winEl) winEl.classList.add('is-dragging');
try { dragBar.setPointerCapture?.(e.pointerId); } catch {}
dragWinState = { id, el: winEl, bar: dragBar, pointerId: e.pointerId, offsetX, offsetY };
return;
}
const winEl = e.target.closest('.tm-win');
if (winEl) kernel.focusWindow(winEl.dataset.win);
if (petDockOpen && !e.target.closest('.tm-pet-anchor') && !e.target.closest('[data-action="toggle-pet-dock"]')) {
petDockOpen = false;
renderPetUi(kernel.getState());
}
};
const onPointerMove = e => {
const st = kernel.getState();
if (st.wheel.open) {
if (rightHoldActive || spaceHoldActive || sliceDragActive) {
updateWheelPointer(e.clientX, e.clientY, { allowDragThrough: true });
} else {
updateWheelRayToClient(e.clientX, e.clientY);
}
return;
}
if (dragWinState) {
const cur = toWindowsPct(e.clientX, e.clientY);
kernel.moveWindow(dragWinState.id, cur.x - dragWinState.offsetX, cur.y - dragWinState.offsetY);
}
};
const onPointerUp = e => {
if (rightHoldActive && e.button === 2) {
rightHoldActive = false;
const elapsed = performance.now() - rightDownAt;
if (subHoverTimer) { clearTimeout(subHoverTimer); subHoverTimer = null; }
const st = kernel.getState();
const chosenSub = activeSubChoice || hitTestSubChip(e.clientX, e.clientY);
activeSubChoice = null;
if (st.wheel.open && chosenSub) {
piePlugin.commit(chosenSub.sliceId, chosenSub.subIdx);
} else if (st.wheel.open && st.wheel.activeSlice >= 0) {
piePlugin.commit(PIE_SLICES[st.wheel.activeSlice].id, 0);
} else if (elapsed >= 200) {
piePlugin.close();
}
} else if (sliceDragActive && e.button === 0) {
sliceDragActive = false;
const chosenSub = activeSubChoice || hitTestSubChip(e.clientX, e.clientY);
activeSubChoice = null;
if (kernel.getState().wheel.open && chosenSub) {
suppressNextWheelClick = true;
if (suppressClickTimer) clearTimeout(suppressClickTimer);
suppressClickTimer = setTimeout(() => { suppressClickTimer = null; suppressNextWheelClick = false; }, 120);
piePlugin.commit(chosenSub.sliceId, chosenSub.subIdx);
}
}
clearDragState();
};
const onPointerCancel = () => {
rightHoldActive = false;
spaceHoldActive = false;
sliceDragActive = false;
activeSubChoice = null;
if (subHoverTimer) { clearTimeout(subHoverTimer); subHoverTimer = null; }
clearDragState();
};
const onClick = e => {
const target = e.target.closest('button, a');
if (!target) {
if (kernel.getState().wheel.open && e.target === wheelLayer) piePlugin.close();
return;
}
if (target.dataset.trymeDl) {
if (typeof onDownloadClick === 'function') onDownloadClick(target.dataset.trymeDl, target.getAttribute('href'));
return;
}
if (target.dataset.preset) {
petDockOpen = false;
kernel.setPreset(target.dataset.preset);
return;
}
if (target.dataset.winAct) {
const id = target.dataset.win;
const act = target.dataset.winAct;
const win = kernel.getState().windows[id];
if (act === 'snap-left') kernel.snapWindow(id, 'left');
else if (act === 'snap-right') kernel.snapWindow(id, 'right');
else if (act === 'maximize') kernel.snapWindow(id, win.snap === 'max' ? 'normal' : 'max');
else if (act === 'pin') kernel.togglePinWindow(id);
return;
}
if (target.dataset.focusWin) {
kernel.focusWindow(target.dataset.focusWin);
return;
}
if (target.dataset.textMode) {
const modes = ['upper', 'lower', 'ascii', 'json'];
const idx = modes.indexOf(target.dataset.textMode);
if (idx >= 0) piePlugin.commit('textTools', idx);
return;
}
if (target.dataset.copy) {
kernel.copyToClipboard(target.dataset.copy, { source: 'snippet' });
const sp = target.querySelector('span');
if (sp) {
const prevTimer = copyTimers.get(target);
if (prevTimer) clearTimeout(prevTimer);
sp.textContent = t(kernel.getState().lang).controls.copied;
const tid = setTimeout(() => {
copyTimers.delete(target);
sp.textContent = t(kernel.getState().lang).controls.copy;
}, 1200);
copyTimers.set(target, tid);
}
return;
}
if (target.dataset.sliceId) {
if (suppressNextWheelClick) return;
const idx = Number(target.dataset.sliceIdx);
const st = kernel.getState();
if (lastSlicePointerType === 'touch' && !(st.wheel.activeSlice === idx && st.wheel.subOpen)) {
piePlugin.setHover(idx, true);
} else {
piePlugin.commit(target.dataset.sliceId, 0);
}
return;
}
if (target.dataset.subSlice) {
if (suppressNextWheelClick) return;
piePlugin.commit(target.dataset.subSlice, Number(target.dataset.subIdx) || 0);
return;
}
if (target.dataset.petAct) {
const act = target.dataset.petAct;
if (act === 'pet' || act === 'feed') kernel.interactPet(act);
else if (act === 'focus') {
petDockOpen = false;
kernel.startFocus(10, t(kernel.getState().lang).pet.name);
} else if (act === 'room') {
petDockOpen = false;
kernel.setPetRoomOpen(true);
}
return;
}
if (target.dataset.cosmetic) {
const res = kernel.togglePetCosmetic(target.dataset.cosmetic);
const str = t(kernel.getState().lang);
const name = str.pet.cosmetics[target.dataset.cosmetic] || target.dataset.cosmetic;
if (!res.ok && res.reason === 'coins') kernel.showHudToast(str.pet.notEnoughCoins(res.need), 'warn');
else if (res.ok) {
const msg = res.unlockedNow ? str.pet.cosmeticUnlocked(name)
: res.equipped ? str.pet.cosmeticEquipped(name)
: str.pet.cosmeticUnequipped(name);
kernel.showHudToast(msg, 'ok');
}
return;
}
if (target.dataset.decor) {
const res = kernel.togglePetDecor(target.dataset.decor);
const str = t(kernel.getState().lang);
const name = str.pet.decors[target.dataset.decor] || target.dataset.decor;
if (!res.ok && res.reason === 'coins') kernel.showHudToast(str.pet.notEnoughCoins(res.need), 'warn');
else if (res.ok) kernel.showHudToast(res.placed ? str.pet.decorPlaced(name) : str.pet.decorRemoved(name), 'ok');
return;
}
const act = target.dataset.action;
if (act === 'open-wheel') {
if (kernel.getState().wheel.open) piePlugin.close();
else piePlugin.openAt(50, 48);
} else if (act === 'close-wheel') {
piePlugin.close();
} else if (act === 'toggle-theme') {
kernel.toggleTheme();
} else if (act === 'reset-sandbox') {
petDockOpen = false;
kernel.reset();
} else if (act === 'toggle-mic') {
kernel.toggleMic('taskbar');
} else if (act === 'dismiss-snap') {
kernel.dismissSnapCard();
} else if (act === 'toggle-pet-dock') {
petDockOpen = !petDockOpen;
renderPetUi(kernel.getState());
} else if (act === 'close-room') {
kernel.setPetRoomOpen(false);
} else if (act === 'dismiss-compare') {
const st = kernel.getState();
const doneCount = getQuestSteps(st).filter(s => s.done).length;
compareDismissedKey = `${st.preset}|${doneCount}`;
compareCardEl.hidden = true;
}
};
const onMouseOver = e => {
if (!kernel.getState().wheel.open || rightHoldActive || sliceDragActive) return;
if (e.target.closest('.tm-wheel-sub')) {
if (subHoverTimer) { clearTimeout(subHoverTimer); subHoverTimer = null; }
return;
}
const btn = e.target.closest('.tm-slice');
if (!btn) return;
const idx = Number(btn.dataset.sliceIdx);
if (kernel.getState().wheel.activeSlice === idx && kernel.getState().wheel.subOpen) return;
if (subHoverTimer) clearTimeout(subHoverTimer);
piePlugin.setHover(idx, false);
subHoverTimer = setTimeout(() => {
subHoverTimer = null;
if (kernel.getState().wheel.open && kernel.getState().wheel.activeSlice === idx) {
piePlugin.setHover(idx, true);
}
}, 160);
};
const onNotesInput = () => {
kernel.setNotesText(notesInput.value, 'user');
};
const onKeyDown = e => {
const inInput = Boolean(e.target.closest('input, textarea'));
const st = kernel.getState();
if (e.key === 'Escape') {
if (st.wheel.open) { piePlugin.close(); e.preventDefault(); }
else if (st.pet.roomOpen) { kernel.setPetRoomOpen(false); e.preventDefault(); }
else if (petDockOpen) { petDockOpen = false; renderPetUi(st); e.preventDefault(); }
return;
}
if (st.wheel.open && !inInput) {
if (/^[1-8]$/.test(e.key)) {
e.preventDefault();
piePlugin.commit(PIE_SLICES[Number(e.key) - 1].id, 0);
return;
}
if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
e.preventDefault();
const next = (st.wheel.activeSlice + 1 + PIE_SLICES.length) % PIE_SLICES.length;
piePlugin.setHover(next, true);
updateWheelRayToSlice(next);
return;
}
if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
e.preventDefault();
const prev = st.wheel.activeSlice <= 0 ? PIE_SLICES.length - 1 : st.wheel.activeSlice - 1;
piePlugin.setHover(prev, true);
updateWheelRayToSlice(prev);
return;
}
if (e.key === 'Enter' && st.wheel.activeSlice >= 0 && (e.target === wheelHubBtn || e.target === desktopEl)) {
e.preventDefault();
piePlugin.commit(PIE_SLICES[st.wheel.activeSlice].id, 0);
return;
}
}
if (!inInput && st.enabledApps.piewheel && ((e.altKey && e.key.toLowerCase() === 'q') || (e.code === 'Space' && !e.repeat && document.activeElement === desktopEl))) {
e.preventDefault();
if (e.code === 'Space') {
spaceHoldActive = true;
spaceDownAt = performance.now();
activeSubChoice = null;
}
piePlugin.openAt(50, 48);
}
};
const onKeyUp = e => {
if (spaceHoldActive && e.code === 'Space') {
spaceHoldActive = false;
const elapsed = performance.now() - spaceDownAt;
const st = kernel.getState();
const chosenSub = activeSubChoice;
activeSubChoice = null;
if (st.wheel.open && chosenSub) {
piePlugin.commit(chosenSub.sliceId, chosenSub.subIdx);
} else if (st.wheel.open && st.wheel.activeSlice >= 0) {
piePlugin.commit(PIE_SLICES[st.wheel.activeSlice].id, 0);
} else if (elapsed >= 200) {
piePlugin.close();
}
}
};
const unsubState = kernel.on('state:change', ({ eventName, payload }, st) => {
switch (eventName) {
case 'window:move': {
const el = winEls.get(payload?.id);
const w = st.windows[payload?.id];
if (el && w) {
el.dataset.snap = w.snap;
el.style.setProperty('--wx', `${w.x}%`);
el.style.setProperty('--wy', `${w.y}%`);
el.style.setProperty('--ww', `${w.w}%`);
el.style.setProperty('--wh', `${w.h}%`);
updateWindowStateBadge(el, w, t(st.lang));
}
return;
}
case 'window:focus': {
for (const [id, el] of winEls) {
const w = st.windows[id];
if (!w) continue;
el.classList.toggle('is-active', st.activeWindow === id);
el.style.setProperty('--wz', String(w.pinned ? w.z + 40 : w.z));
}
for (const [id, btn] of tbWinBtns) btn.classList.toggle('is-active', id === st.activeWindow);
return;
}
case 'notes:edit':
return;
case 'piewheel:open':
case 'piewheel:hover':
case 'piewheel:close':
renderWheel(st);
return;
case 'hud:toast':
case 'hud:toast-clear':
renderHudToast(st);
if (st.hud.toast) liveRegion.textContent = st.hud.toast.message;
return;
case 'focus:tick': {
if (petDockOpen) {
const span = petDockEl.querySelector('[data-pet-act="focus"] span');
if (span) span.textContent = `${t(st.lang).controls.focusRunning} ${fmtCountdown(st.focus.remainingSec)}`;
}
return;
}
case 'quest:step':
renderSidebar(st);
return;
case 'pet:move':
if (prefersReducedMotion()) drawPetOnce(st);
return;
case 'preset:change':
case 'sandbox:reset':
petDockOpen = false;
petWalkX = st.pet.x;
petWalkDir = 1;
petPatrolIdleUntil = 0;
roomPetX = 48;
roomPetDir = 1;
roomPatrolIdleUntil = 0;
lastRoomKey = '';
compareDismissedKey = '';
compareRenderedKey = '';
renderAll();
syncPetLoop();
syncRoomLoop();
return;
default:
renderAll();
syncPetLoop();
syncRoomLoop();
if (st.hud.toast) liveRegion.textContent = st.hud.toast.message;
}
});
desktopEl.addEventListener('contextmenu', onContextMenu);
root.addEventListener('pointerdown', onPointerDown);
window.addEventListener('pointermove', onPointerMove);
window.addEventListener('pointerup', onPointerUp);
window.addEventListener('pointercancel', onPointerCancel);
window.addEventListener('blur', onPointerCancel);
root.addEventListener('click', onClick);
root.addEventListener('mouseover', onMouseOver);
notesInput.addEventListener('input', onNotesInput);
root.addEventListener('keydown', onKeyDown);
window.addEventListener('keyup', onKeyUp);
function unmount() {
clearInterval(secInterval);
stopPetLoop();
stopRoomLoop();
if (io) io.disconnect();
document.removeEventListener('visibilitychange', onVisChange);
if (subHoverTimer) clearTimeout(subHoverTimer);
if (suppressClickTimer) clearTimeout(suppressClickTimer);
for (const tid of copyTimers.values()) clearTimeout(tid);
copyTimers.clear();
atlasImg.onload = null;
clearDragState();
unsubState();
desktopEl.removeEventListener('contextmenu', onContextMenu);
root.removeEventListener('pointerdown', onPointerDown);
window.removeEventListener('pointermove', onPointerMove);
window.removeEventListener('pointerup', onPointerUp);
window.removeEventListener('pointercancel', onPointerCancel);
window.removeEventListener('blur', onPointerCancel);
root.removeEventListener('click', onClick);
root.removeEventListener('mouseover', onMouseOver);
notesInput.removeEventListener('input', onNotesInput);
root.removeEventListener('keydown', onKeyDown);
window.removeEventListener('keyup', onKeyUp);
container.replaceChildren();
}
return { unmount };
}
function mountTryMe(container, options = {}) {
const lang = options.lang || (typeof document !== 'undefined' && document.documentElement.lang === 'en' ? 'en' : 'vi');
const preset = options.preset || 'suite';
const hostTheme = options.theme || (typeof document !== 'undefined' && document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
const kernel = createTryMeKernel({ lang, preset, theme: hostTheme, syncGlobal: true });
const piePlugin = kernel.registerPlugin(pieWheelPlugin);
const hud = kernel.registerPlugin(hudPlugin);
const petPlugin = kernel.registerPlugin(desktopPetPlugin);
const emitHost = (name, detail) => {
if (typeof options.onTelemetry === 'function') options.onTelemetry(name, detail);
if (typeof document !== 'undefined') {
document.dispatchEvent(new CustomEvent('tryme:event', { detail: { name, ...detail } }));
if (name === 'tryme-start') document.dispatchEvent(new CustomEvent('devorbit-lab', { detail: 'tryme-start' }));
if (name === 'tryme-complete') document.dispatchEvent(new CustomEvent('devorbit-lab', { detail: 'tryme-complete' }));
}
};
const storyboard = attachStoryboard(kernel, { onTelemetry: emitHost });
const ui = mountDesktopShell(container, kernel, {
piePlugin,
downloads: options.downloads || {},
atlasUrl: options.atlasUrl || '',
onDownloadClick: (slug, href) => emitHost('tryme-download-click', { slug, href, preset: kernel.getState().preset })
});
const syncHostUrl = (nextPreset) => {
if (!options.syncUrl || typeof window === 'undefined') return;
const url = new URL(window.location.href);
if (nextPreset === 'suite') url.searchParams.delete('app');
else url.searchParams.set('app', nextPreset);
if (window.history?.replaceState && url.toString() !== window.location.href) {
window.history.replaceState(window.history.state, '', url.toString());
}
const langLink = document.querySelector('header.site a.lang');
if (langLink) {
try {
const lUrl = new URL(langLink.href);
if (nextPreset === 'suite') lUrl.searchParams.delete('app');
else lUrl.searchParams.set('app', nextPreset);
langLink.href = lUrl.toString();
} catch { /* bỏ qua URL không hợp lệ */ }
}
};
syncHostUrl(kernel.getState().preset);
const unsubPreset = kernel.on('preset:change', ({ preset: nextPreset }) => syncHostUrl(nextPreset));
let themeObserver = null;
if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined' && !options.theme) {
themeObserver = new MutationObserver(() => {
const next = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
kernel.setTheme(next);
});
themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
}
emitHost('tryme-open', { preset: kernel.getState().preset });
function destroy() {
unsubPreset();
themeObserver?.disconnect();
storyboard.dispose();
hud.dispose?.();
petPlugin.dispose?.();
kernel.dispose?.();
ui.unmount();
}
return { kernel, destroy };
}
if (typeof customElements !== 'undefined' && !customElements.get('tryme-stage')) {
class TryMeStageElement extends HTMLElement {
connectedCallback() {
if (this._instance) return;
const preset = this.getAttribute('preset') || 'suite';
const lang = this.getAttribute('lang') || document.documentElement.lang || 'vi';
const atlasUrl = this.getAttribute('atlas-url') || '';
const syncUrl = this.hasAttribute('sync-url');
let downloads = {};
const cfgId = this.getAttribute('config-id');
if (cfgId) {
try {
const el = document.getElementById(cfgId);
if (el) downloads = JSON.parse(el.textContent || '{}');
} catch { /* bỏ qua JSON lỗi */ }
}
const queryApp = syncUrl ? new URLSearchParams(window.location.search).get('app') : null;
this._instance = mountTryMe(this, {
lang,
preset: queryApp || preset,
atlasUrl,
downloads,
syncUrl
});
}
disconnectedCallback() {
this._instance?.destroy();
this._instance = null;
}
}
customElements.define('tryme-stage', TryMeStageElement);
}
global.TryMe = { mountTryMe, createTryMeKernel, registerPlugin, listPlugins, validatePluginSpec, pieWheelPlugin, hudPlugin, desktopPetPlugin, attachStoryboard, getQuestSteps };
})(typeof window !== "undefined" ? window : globalThis);
