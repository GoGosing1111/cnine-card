export class SoopWatchError extends Error {
  constructor(code, message, status = 400) { super(message); this.code = code; this.status = status; }
}
const invalid = message => { throw new SoopWatchError('SOOP_WATCH_INVALID', message); };
export function validSoopId(value) {
  return typeof value === 'string' && value.length > 0 && value.length <= 128 && !/[\s\u0000-\u001f\u007f]/u.test(value);
}
function ids(value, maximum, label) {
  if (!Array.isArray(value) || !value.length || value.length > maximum || value.some(id => !validSoopId(id))) invalid(`${label} 목록을 확인하세요.`);
  return [...new Set(value)];
}
function date(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) invalid('집계 날짜를 확인하세요.');
  const parsed = new Date(value+'T00:00:00Z');
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0,10) !== value) invalid('집계 날짜를 확인하세요.');
  return parsed;
}
export function normalizeWatchRequest(input = {}) {
  const userSoopIds = ids(input.userSoopIds, 1000, '사용자'), streamerIds = ids(input.streamerIds, 50, '방송');
  const start = date(input.dateGte), end = date(input.dateLt), maximum = new Date(start);
  // Calendar-month limit, clamped to the last day of the destination month.
  maximum.setUTCDate(1); maximum.setUTCMonth(maximum.getUTCMonth()+3);
  const lastDay = new Date(Date.UTC(maximum.getUTCFullYear(),maximum.getUTCMonth()+1,0)).getUTCDate();
  maximum.setUTCDate(Math.min(start.getUTCDate(),lastDay));
  if (end <= start || end > maximum) invalid('집계 기간은 시작일 포함·종료일 제외, 최대 3개월입니다.');
  const page = input.pagination?.page ?? 1, size = input.pagination?.size ?? 100;
  if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(size) || size < 1 || size > 200) invalid('랭킹 페이지를 확인하세요.');
  return {userSoopIds,streamerIds,dateGte:input.dateGte,dateLt:input.dateLt,pagination:{page,size},includeStreamerRankings:false};
}
export function validateWatchResponse(body, request, {singleViewerDay = false} = {}) {
  const fail = (field, detail) => {
    const error=new SoopWatchError('SOOP_WATCH_BAD_RESPONSE','DK 시청시간 응답을 검증하지 못했습니다.',502);
    error.field=field;
    error.detail=detail;
    throw error;
  };
  const count = value => Number.isSafeInteger(value) ? value : typeof value;
  const datePart = value => typeof value==='string' && /^\d{4}-\d{2}-\d{2}(?:$|T)/.test(value) ? value.slice(0,10) : typeof value;
  const ranking = body?.ranking, {page,size} = request.pagination, total = request.userSoopIds.length;
  if (body?.dateGte !== request.dateGte || body?.dateLt !== request.dateLt) {
    fail('period',{start:datePart(body?.dateGte),end:datePart(body?.dateLt),ranking:!!ranking,nestedRanking:!!body?.data?.ranking});
  }
  const generatedAt=body?.generatedAt;
  const parseable=typeof generatedAt==='string' && Number.isFinite(Date.parse(generatedAt));
  const zoned=parseable && /(?:Z|[+-]\d{2}:\d{2})$/.test(generatedAt);
  if (!zoned) {
    // Only the echoed KST interval and the verified viewer row determine a daily reward.
    // A provider timestamp without a usable offset cannot identify a ranking snapshot.
    const oneDay=Date.parse(request.dateLt+'T00:00:00Z')-Date.parse(request.dateGte+'T00:00:00Z')===86400000;
    if (!singleViewerDay || total!==1 || page!==1 || !oneDay || !parseable || !/^\d{4}-\d{2}-\d{2}(?:T|$)/.test(generatedAt)) {
      fail('generatedAt',{date:datePart(generatedAt),parseable});
    }
  }
  if (!ranking || ranking.total!==total) fail('ranking.total',{total:count(ranking?.total)});
  if (ranking.page!==page || ranking.size!==size) fail('ranking.pagination',{page:count(ranking.page),size:count(ranking.size)});
  if (!Array.isArray(ranking.data) || ranking.data.length!==Math.max(0,Math.min(size,total-(page-1)*size)) || ranking.more!==(page*size<total)) {
    fail('ranking.coverage',{rows:Array.isArray(ranking.data) ? ranking.data.length : typeof ranking.data,more:typeof ranking.more==='boolean' ? ranking.more : typeof ranking.more});
  }
  const allowed = new Set(request.userSoopIds), seen = new Set();
  let previous;
  const data = ranking.data.map((row,index) => {
    const position = (page-1)*size+index+1;
    if (!allowed.has(row?.soopUserId) || seen.has(row.soopUserId)) fail('row.identity',{type:typeof row?.soopUserId,duplicate:seen.has(row?.soopUserId)});
    if (!Number.isSafeInteger(row.watchSeconds) || row.watchSeconds<0) fail('row.watchSeconds',{type:typeof row.watchSeconds});
    if (row.position!==position || !Number.isSafeInteger(row.rank) || row.rank<1 || row.rank>position) fail('row.rank',{position:count(row.position),rank:count(row.rank)});
    if (previous && (row.watchSeconds > previous.watchSeconds || (row.watchSeconds === previous.watchSeconds ? row.rank !== previous.rank : row.rank !== position))) fail('row.order');
    seen.add(row.soopUserId); previous = row;
    return {soopUserId:row.soopUserId,watchSeconds:row.watchSeconds,position,rank:row.rank};
  });
  return {dateGte:body.dateGte,dateLt:body.dateLt,generatedAt:zoned ? generatedAt : null,ranking:{data,total,page,size,more:ranking.more}};
}
export function watchMonthPeriod(month, now = Date.now()) {
  const localDay = new Date(now+9*3600000).toISOString().slice(0,10), current = localDay.slice(0,7);
  month = month || current;
  if (!/^\d{4}-(?:0[1-9]|1[0-2])$/.test(month) || month > current) invalid('현재 월 또는 지난 월을 선택하세요.');
  const [year,number] = month.split('-').map(Number);
  const calendarDateLt = new Date(Date.UTC(year,number,1)).toISOString().slice(0,10);
  // DK's supplier rejects future days beyond today's exclusive end with 502.
  // Include today's available watch time; never query the remaining future days.
  const dateLt = month===current ? new Date(Date.parse(localDay+'T00:00:00Z')+86400000).toISOString().slice(0,10) : calendarDateLt;
  return {month,dateGte:month+'-01',dateLt,calendarDateLt,timezone:'Asia/Seoul',monthInProgress:month===current};
}
