import { WIP_BLOCK_MIN_DAYS, WIP_REMARK_MAX } from '@/types/api';

/**
 * English copy of the source console (source v15 is English-only).
 * Keep the wording identical to `source_package/creative/i18n.jsx` (en).
 */
const en = {
  outsourcedCompleted: 'Outsourced · Completed',
  materialIssuedPending: 'Material Issue',
  parallelProcesses: 'Parallel',
  exportExcel: 'Export Excel', exporting: 'Exporting…', exportError: 'Could not export Excel',
  processFilter: 'Filter by process',
  outsourced: 'Outsourced',
  titleMain: 'WIP Stock Analysis',
  brandSub: 'Germton Group · WIP intelligence',
  snapshot: 'Snapshot',

  levels: [
    { label: '≤ 14 days on the line', legend: 'Green · 0–14 days in WIP' },
    { label: '15–21 days · > 2 weeks', legend: 'Yellow · 15–21 days in WIP' },
    { label: '22–28 days · > 3 weeks', legend: 'Orange · 22–28 days in WIP' },
    { label: '29+ days · > 4 weeks', legend: 'Red · 29 days or more in WIP' },
  ],

  styleUnit: (n: number): string => (n === 1 ? 'style' : 'styles'),
  pcs: 'pcs',
  allAges: 'All ages',
  stagesCount: (n: number, total: number) => `${n} of ${total} stages`,
  clearScope: 'Clear filter',
  auditBanner: (n: number) =>
    `Showing ${n} styles already received into the semi-finished warehouse — duplicated in WIP, they should be excluded.`,

  searchPlaceholder: 'Search style, PO or WO…',
  searchAria: 'Search by style, PO or WO',
  searchClear: 'Clear search',
  emptyTitle: 'No styles match this filter.',
  emptySearch: (q: string) =>
    `Nothing matches “${q}”. Try a style number like AW26-TS-221 or a PO like PO-88302.`,
  emptyBody: (scope: string) => `Pick another age band or clear the filter to see styles in ${scope}.`,

  loadingData: 'Loading WIP data',
  loadingHint: 'Please wait while we prepare your dashboard.',
  loadError: 'Could not load the WIP snapshot.',
  retry: 'Retry',

  cols: {
    style: 'Style',
    po: 'Cust PO',
    buyer: 'Buyer',
    type: 'Product Type',
    qty: 'Qty',
    completedQty: 'Completed Qty',
    start: 'Start date',
    latest: 'Lastest Date',
    step: 'Bottleneck step',
    idle: 'Idle days',
    remark: 'Remark',
    smv: 'SMV (M)',
    alert: 'Alert',
  },
  idleHeadTip: 'Snapshot − last step swipe inside the stage. Flags goods with no progress.',
  latestHeadTip: 'Date of the most recent card swipe at this stage.',
  swipeTitle: 'Most recent card swipe at this stage',
  dupTag: 'DUP',
  ageHeadTip: 'Age = snapshot − issue date (ngày phát liệu)',
  ageCell: (age: number) => `${age}${age === 1 ? ' DAY' : ' DAYS'}`,
  ageTitle: (age: number, issue: string, asOf: string) =>
    `Age = ${asOf} − issue date ${issue} = ${age} ${age === 1 ? 'day' : 'days'}`,
  prevPage: 'Previous page',
  nextPage: 'Next page',
  pageOfText: (total: number) => `of ${total}`,
  total: 'Total:',
  rowsPerStage: 'Rows / stage',
  rowsAll: 'All',
  sdOpenTip: 'Open the step-by-step detail of this style',

  remarkPlaceholder: 'Add note',
  remarkMax: WIP_REMARK_MAX,
  remarkSaving: 'Saving…',
  remarkError: 'Note not saved',

  sdBack: 'All stages',
  sdBackTip: 'Back to the stage list',
  sdIssue: 'Fabric issue',
  sdIssueMeta: 'material released',
  sdTodo: 'not started',
  sdInProgress: 'In progress',
  waitingDays: (days: number) => `${days}d`,
  waitingForTransfer: 'Waiting for transfer',
  waitingForSewing: 'Waiting for sewing',
  sdInStage: (days: number, isNow: boolean) =>
    isNow ? `${days} ${days === 1 ? 'day' : 'days'} so far` : `${days} ${days === 1 ? 'day' : 'days'} in stage`,
  sdArrowTip: (days: number) => `${days} ${days === 1 ? 'day' : 'days'} between these two steps`,
  sdAge: 'Age',
  sdValue: 'Value',
  sdStage: 'Current Process',
  sdDaysWord: (n: number): string => (n === 1 ? 'day since issue' : 'days since issue'),
  sdIdle: (n: number) => (n === 0 ? 'swiped today' : `${n} ${n === 1 ? 'day idle' : 'days idle'}`),
  sdSince: (date: string) => `since ${date}`,
  sdNpl: 'Material detail',
  sdNplTotal: 'Material cost',
  nplCols: {
    category: 'Category',
    code: 'Code',
    item: 'Item',
    lotNo: 'Lot No.',
    unit: 'Unit',
    qty: 'Qty',
    value: 'Value',
  },
  blockedDays: (days: number) => `Blocked: ${days} ${days === 1 ? 'Day' : 'Days'}`,
  blockMinDays: WIP_BLOCK_MIN_DAYS,
  woQty: 'WO quantity',
  moValue: 'MO WIP value',
  materialIssue: 'Material issue',
  remaining: (n: string, unit: string) => `${n} ${unit} left`,
  recordedQty: (n: string) => `${n} pcs recorded`,
  remainingUnknown: 'Remaining quantity is unknown. Recorded quantity is not the remaining quantity.',
  maxIdle: (n: number) => `Blocked: ${n} ${n === 1 ? 'Day' : 'Days'}`,
  remarkSaved: 'Remark saved',
  missingProcess: 'WO or Process is not available',
  language: 'Language',
  userGuide: 'User guide',
  qtyShare: 'Share of total quantity across the four age groups',
};

const vi: typeof en = {
  ...en,
  userGuide: 'Hướng dẫn sử dụng',
  loadingData: 'Đang tải dữ liệu WIP',
  loadingHint: 'Vui lòng chờ trong giây lát để hiển thị dữ liệu.',
  outsourcedCompleted: 'Gia công ngoài · Đã hoàn thành',
  materialIssuedPending: 'Phát liệu',
  parallelProcesses: 'Song song',
  exportExcel: 'Xuất Excel', exporting: 'Đang xuất…', exportError: 'Không thể xuất Excel',
  processFilter: 'Lọc theo công đoạn',
  outsourced: 'Gia công ngoài',
  recordedQty: n => `Đã ghi nhận ${n} cái`,
  remainingUnknown: 'Chưa xác định số lượng còn lại. Số đã ghi nhận không phải số lượng còn lại.',
  qtyShare: 'Tỷ lệ số lượng trên tổng số lượng của bốn nhóm tuổi tồn',
  titleMain: 'Phân tích tồn kho WIP', brandSub: 'Germton Group · Quản lý WIP', snapshot: 'Ngày dữ liệu',
  levels: [{ label: '≤ 14 ngày', legend: '0–14 ngày tồn WIP' }, { label: '15–21 ngày', legend: '15–21 ngày tồn WIP' }, { label: '22–28 ngày', legend: '22–28 ngày tồn WIP' }, { label: '29+ ngày', legend: 'Từ 29 ngày tồn WIP' }],
  styleUnit: () => 'mã hàng', pcs: 'cái', allAges: 'Tất cả tuổi tồn',
  stagesCount: (n, total) => `${n} / ${total} công đoạn`, clearScope: 'Bỏ bộ lọc',
  auditBanner: n => `Đang hiển thị ${n} mã hàng đã nhập kho bán thành phẩm, bị trùng trong WIP và cần loại trừ.`,
  searchPlaceholder: 'Tìm mã hàng, PO hoặc WO…', searchAria: 'Tìm theo mã hàng, PO hoặc WO', searchClear: 'Xóa tìm kiếm',
  emptyTitle: 'Không có mã hàng phù hợp.', emptySearch: q => `Không tìm thấy “${q}”. Hãy thử mã hàng, PO hoặc WO khác.`,
  emptyBody: scope => `Chọn nhóm tuổi tồn khác hoặc bỏ bộ lọc để xem mã hàng trong ${scope}.`,
  loadError: 'Không tải được dữ liệu WIP.', retry: 'Thử lại',
  cols: { style: 'Mã hàng', po: 'Cust PO', buyer: 'Khách hàng', type: 'Loại sản phẩm', qty: 'Số lượng', completedQty: 'Số lượng hoàn thành', start: 'Ngày bắt đầu', latest: 'Quẹt gần nhất', step: 'Bước nghẽn', idle: 'Ngày chưa quẹt', remark: 'Ghi chú', smv: 'SMV (phút)', alert: 'Tuổi tồn' },
  idleHeadTip: 'Số ngày từ lần quẹt gần nhất đến ngày dữ liệu.', latestHeadTip: 'Ngày quẹt thẻ gần nhất tại công đoạn.', swipeTitle: 'Lần quẹt gần nhất tại công đoạn',
  dupTag: 'TRÙNG', ageHeadTip: 'Tuổi tồn = ngày dữ liệu − ngày phát liệu', ageCell: n => `${n} NGÀY`, ageTitle: (n, issue, asOf) => `Tuổi tồn = ${asOf} − ${issue} = ${n} ngày`,
  prevPage: 'Trang trước', nextPage: 'Trang sau', pageOfText: n => `/ ${n}`, total: 'Tổng:', rowsPerStage: 'Dòng / công đoạn', rowsAll: 'Tất cả', sdOpenTip: 'Xem chi tiết công đoạn của mã hàng',
  remarkPlaceholder: 'Thêm ghi chú', remarkSaving: 'Đang lưu…', remarkError: 'Chưa lưu được ghi chú',
  sdBack: 'Tất cả công đoạn', sdBackTip: 'Quay lại danh sách công đoạn', sdIssue: 'Phát vải', sdIssueMeta: 'Đã phát nguyên liệu', sdTodo: 'Chưa bắt đầu', sdInProgress: 'Đang thực hiện',
  waitingDays: n => `${n} ngày`, waitingForTransfer: 'Đang chờ chuyển công đoạn', waitingForSewing: 'Đang chờ may',
  sdInStage: (n, now) => now ? `Đã ${n} ngày` : `${n} ngày tại công đoạn`, sdArrowTip: n => `${n} ngày giữa hai công đoạn`,
  sdAge: 'Tuổi tồn', sdValue: 'Giá trị', sdStage: 'Công đoạn hiện tại', sdDaysWord: () => 'ngày từ khi phát liệu', sdIdle: n => n === 0 ? 'Đã quẹt hôm nay' : `${n} ngày chưa quẹt`, sdSince: d => `từ ${d}`,
  sdNpl: 'Chi tiết nguyên phụ liệu', sdNplTotal: 'Giá trị nguyên phụ liệu',
  nplCols: { category: 'Nhóm', code: 'Mã', item: 'Tên nguyên liệu', lotNo: 'Số lô', unit: 'Đơn vị', qty: 'Số lượng', value: 'Giá trị' },
  blockedDays: n => `Nghẽn ${n} ngày`, woQty: 'Số lượng WO', moValue: 'Giá trị WIP của MO', materialIssue: 'Phát nguyên liệu', remaining: n => `Còn ${n} cái`, maxIdle: n => `Nghẽn: ${n} ngày`, remarkSaved: 'Đã lưu ghi chú', missingProcess: 'Không có WO hoặc công đoạn', language: 'Ngôn ngữ',
};

const zh: typeof en = {
  ...en,
  userGuide: '使用指南',
  loadingData: '正在加载在制品数据',
  loadingHint: '正在准备数据，请稍候。',
  outsourcedCompleted: '外协加工 · 已完成',
  materialIssuedPending: '发料',
  parallelProcesses: '并行',
  exportExcel: '导出 Excel', exporting: '正在导出…', exportError: '无法导出 Excel',
  processFilter: '按工序筛选',
  outsourced: '外协加工',
  recordedQty: n => `已记录 ${n} 件`,
  remainingUnknown: '剩余数量未知，已记录数量不等于剩余数量。',
  qtyShare: '占四个库龄组总数量的比例',
  titleMain: '在制品库存分析', brandSub: 'Germton Group · 在制品管理', snapshot: '数据日期',
  levels: [{ label: '≤ 14 天', legend: '在制品库龄 0–14 天' }, { label: '15–21 天', legend: '在制品库龄 15–21 天' }, { label: '22–28 天', legend: '在制品库龄 22–28 天' }, { label: '29+ 天', legend: '在制品库龄 29 天及以上' }],
  styleUnit: () => '款', pcs: '件', allAges: '全部库龄', stagesCount: (n, total) => `${n} / ${total} 道工序`, clearScope: '清除筛选',
  auditBanner: n => `显示 ${n} 款已入半成品仓的款式，与在制品重复，应予排除。`,
  searchPlaceholder: '搜索款号、PO 或 WO…', searchAria: '按款号、PO 或 WO 搜索', searchClear: '清除搜索',
  emptyTitle: '没有符合条件的款式。', emptySearch: q => `未找到“${q}”，请尝试其他款号、PO 或 WO。`, emptyBody: scope => `请选择其他库龄或清除筛选以查看${scope}中的款式。`,
  loadError: '无法加载在制品数据。', retry: '重试',
  cols: { style: '款号', po: 'Cust PO', buyer: '客户', type: '产品类型', qty: '数量', completedQty: '完成数量', start: '开始日期', latest: '最近刷卡日期', step: '瓶颈工步', idle: '未刷卡天数', remark: '备注', smv: 'SMV（分钟）', alert: '库龄' },
  idleHeadTip: '数据日期与该工序最近刷卡日期之差。', latestHeadTip: '该工序最近一次刷卡的日期。', swipeTitle: '该工序最近一次刷卡', dupTag: '重复', ageHeadTip: '库龄 = 数据日期 − 发料日期',
  ageCell: n => `${n} 天`, ageTitle: (n, issue, asOf) => `库龄 = ${asOf} − ${issue} = ${n} 天`, prevPage: '上一页', nextPage: '下一页', pageOfText: n => `/ ${n}`, total: '合计：', rowsPerStage: '每工序行数', rowsAll: '全部', sdOpenTip: '查看此款式的工序详情',
  remarkPlaceholder: '添加备注', remarkSaving: '保存中…', remarkError: '备注未保存',
  sdBack: '全部工序', sdBackTip: '返回工序列表', sdIssue: '面料发放', sdIssueMeta: '已发料', sdTodo: '未开始', sdInProgress: '进行中',
  waitingDays: n => `${n}天`, waitingForTransfer: '等待转序', waitingForSewing: '等待缝制',
  sdInStage: (n, now) => now ? `已进行 ${n} 天` : `工序用时 ${n} 天`, sdArrowTip: n => `两道工序间隔 ${n} 天`,
  sdAge: '库龄', sdValue: '金额', sdStage: '当前工序', sdDaysWord: () => '天（自发料起）', sdIdle: n => n === 0 ? '今天已刷卡' : `${n} 天未刷卡`, sdSince: d => `自 ${d} 起`, sdNpl: '原辅料明细', sdNplTotal: '原辅料金额',
  nplCols: { category: '类别', code: '编码', item: '物料名称', lotNo: '批号', unit: '单位', qty: '数量', value: '金额' },
  blockedDays: n => `停滞 ${n} 天`, woQty: '工单数量', moValue: 'MO 在制品金额', materialIssue: '物料发放', remaining: n => `剩余 ${n} 件`, maxIdle: n => `停滞：${n} 天`, remarkSaved: '备注已保存', missingProcess: '缺少工单或工序', language: '语言',
};

export type Language = 'en' | 'zh' | 'vi';
const dictionaries = { en, zh, vi };
let language: Language = 'en';
try {
  const saved = localStorage.getItem('wip-language');
  if (saved === 'en' || saved === 'zh' || saved === 'vi') language = saved;
} catch { /* Storage may be unavailable. */ }
export let T = dictionaries[language];
const listeners = new Set<() => void>();
export const getLanguage = () => language;
export const subscribeLanguage = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
export const setLanguage = (next: Language) => {
  language = next;
  T = dictionaries[next];
  document.documentElement.lang = next === 'zh' ? 'zh-CN' : next;
  try { localStorage.setItem('wip-language', next); } catch { /* Keep the in-memory selection. */ }
  listeners.forEach(listener => listener());
};
document.documentElement.lang = language === 'zh' ? 'zh-CN' : language;
