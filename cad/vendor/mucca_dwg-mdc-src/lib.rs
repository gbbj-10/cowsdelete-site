// Mucca CAD: DXF text -> DWG bytes via acadrust (MPL-2.0)
// 2026-12-20: + mdwg_to_mdc — DWG -> 무카 압축 형식(MDC1), DXF 글자를 만들지 않음 (DxfWriter::write_with_stream 사용)
use acadrust::{DxfReader, DwgWriter};
use std::io::Cursor;
use acadrust::io::dxf::{DxfStreamWriter, DxfWriter as MdcDxfWriter};
use acadrust::types::Handle;
use std::collections::HashMap;
static mut OUT: Vec<u8> = Vec::new();
static mut ERR: Vec<u8> = Vec::new();
static mut COUNT: usize = 0;
#[no_mangle] pub extern "C" fn mdwg_alloc(n: usize) -> *mut u8 { let mut v = Vec::<u8>::with_capacity(n); let p = v.as_mut_ptr(); std::mem::forget(v); p }
#[no_mangle] pub extern "C" fn mdwg_free(p: *mut u8, n: usize) { unsafe { drop(Vec::from_raw_parts(p, 0, n)); } }
pub fn convert(dxf: &[u8], ver: i32) -> Result<Vec<u8>, String> {
    let mut doc = DxfReader::from_reader(Cursor::new(dxf.to_vec())).map_err(|e| e.to_string())?.read().map_err(|e| e.to_string())?;
    doc.version = match ver { 2004 => acadrust::types::DxfVersion::AC1018, 2010 => acadrust::types::DxfVersion::AC1024, 2013 => acadrust::types::DxfVersion::AC1027, 2018 => acadrust::types::DxfVersion::AC1032, _ => acadrust::types::DxfVersion::AC1015 };
    DwgWriter::write_to_vec(&doc).map_err(|e| e.to_string())
}
/// returns 0 ok (bytes in out), 1 error (message in err)
#[no_mangle] pub extern "C" fn mdwg_convert(p: *const u8, n: usize, ver: i32) -> i32 {
    let input = unsafe { std::slice::from_raw_parts(p, n) };
    unsafe { match convert(input, ver) { Ok(v) => { OUT = v; 0 } Err(e) => { ERR = e.into_bytes(); 1 } } }
}
#[no_mangle] pub extern "C" fn mdwg_out_ptr() -> *const u8 { unsafe { (*std::ptr::addr_of!(OUT)).as_ptr() } }
#[no_mangle] pub extern "C" fn mdwg_out_len() -> usize { unsafe { (*std::ptr::addr_of!(OUT)).len() } }
#[no_mangle] pub extern "C" fn mdwg_err_ptr() -> *const u8 { unsafe { (*std::ptr::addr_of!(ERR)).as_ptr() } }
#[no_mangle] pub extern "C" fn mdwg_err_len() -> usize { unsafe { (*std::ptr::addr_of!(ERR)).len() } }
/// DWG bytes -> ASCII DXF (same version as the file). failsafe=1 keeps going past broken objects.
pub fn dwg_to_dxf(dwg: &[u8], failsafe: bool) -> Result<Vec<u8>, String> {
    let mut o = acadrust::DwgReadOptions::default();
    o.failsafe = failsafe;
    let mut r = acadrust::DwgReader::from_stream_with_options(Cursor::new(dwg.to_vec()), o);
    let doc = r.read().map_err(|e| e.to_string())?;
    unsafe { COUNT = doc.entities().count(); }
    acadrust::DxfWriter::new(&doc).write_to_vec().map_err(|e| e.to_string())
}
#[no_mangle] pub extern "C" fn mdwg_to_dxf(p: *const u8, n: usize, failsafe: i32) -> i32 {
    let input = unsafe { std::slice::from_raw_parts(p, n) };
    unsafe { match dwg_to_dxf(input, failsafe != 0) { Ok(v) => { OUT = v; 0 } Err(e) => { ERR = e.into_bytes(); 1 } } }
}
#[no_mangle] pub extern "C" fn mdwg_clear() { unsafe { OUT = Vec::new(); ERR = Vec::new(); } }
/// entities in model+paper space of the last DWG read (0 = nothing readable)
#[no_mangle] pub extern "C" fn mdwg_count() -> usize { unsafe { COUNT } }

/* ---- 무카 압축 형식 MDC1 ----
   글자 DXF 작성기(DxfTextWriter)와 같은 코드·값 짝을 받아:
   kind 0 = 숫자(f64) · 1 = 문자열(문자열 표 번호) · 2 = 핸들(f64, 화면 쪽에서 필요할 때만 16진 글자로)
   문자열은 글자 작성기와 똑같이 바꿈(^ 뒤 공백, 줄바꿈 → \P). 같은 문자열은 표에 한 번만.
   배치: [머리 32바이트: "MDC1", 짝 수, 숫자 수, 문자열 참조 수, 문자열 표 수, 표 바이트 수, 0, 0]
         nums f64[] · srefs u32[] · codes i16[] · kinds u8[] · (4바이트 맞춤) · 표 길이 u32[] · 표 바이트 */
struct Mdc { codes: Vec<i16>, kinds: Vec<u8>, nums: Vec<f64>, srefs: Vec<u32>, tab: HashMap<String, u32>, tlist: Vec<String> }
impl Mdc {
    fn new(n: usize) -> Self { Mdc { codes: Vec::with_capacity(n * 14), kinds: Vec::with_capacity(n * 14), nums: Vec::with_capacity(n * 10), srefs: Vec::with_capacity(n * 4), tab: HashMap::new(), tlist: Vec::new() } }
    #[inline] fn num(&mut self, code: i32, v: f64) { self.codes.push(code as i16); self.kinds.push(0); self.nums.push(v); }
    #[inline] fn sref(&mut self, code: i32, s: &str) {
        let id = match self.tab.get(s) { Some(&i) => i, None => { let i = self.tlist.len() as u32; self.tlist.push(s.to_string()); self.tab.insert(s.to_string(), i); i } };
        self.codes.push(code as i16); self.kinds.push(1); self.srefs.push(id);
    }
    fn finish(self) -> Vec<u8> {
        let tb: usize = self.tlist.iter().map(|s| s.len()).sum();
        let mut o = Vec::with_capacity(32 + self.nums.len() * 8 + self.srefs.len() * 4 + self.codes.len() * 3 + 8 + self.tlist.len() * 4 + tb);
        o.extend_from_slice(b"MDC1");
        for v in [self.codes.len(), self.nums.len(), self.srefs.len(), self.tlist.len(), tb, 0, 0] { o.extend_from_slice(&(v as u32).to_le_bytes()); }
        for v in &self.nums { o.extend_from_slice(&v.to_le_bytes()); }
        for v in &self.srefs { o.extend_from_slice(&v.to_le_bytes()); }
        for v in &self.codes { o.extend_from_slice(&v.to_le_bytes()); }
        o.extend_from_slice(&self.kinds);
        while o.len() % 4 != 0 { o.push(0); }
        for s in &self.tlist { o.extend_from_slice(&(s.len() as u32).to_le_bytes()); }
        for s in &self.tlist { o.extend_from_slice(s.as_bytes()); }
        o
    }
}
impl DxfStreamWriter for Mdc {
    fn write_string(&mut self, code: i32, value: &str) -> acadrust::error::Result<()> {
        let mut v: std::borrow::Cow<str> = std::borrow::Cow::Borrowed(value);
        if v.contains('^') { let mut e = String::with_capacity(v.len() + 4); let mut ch = v.chars().peekable(); while let Some(c) = ch.next() { e.push(c); if c == '^' && ch.peek() != Some(&' ') { e.push(' '); } } v = std::borrow::Cow::Owned(e); }
        if v.contains('\n') || v.contains('\r') { v = std::borrow::Cow::Owned(v.replace("\r\n", "\\P").replace('\r', "\\P").replace('\n', "\\P")); }
        self.sref(code, &v); Ok(())
    }
    fn write_xrecord_string(&mut self, code: i32, value: &str) -> acadrust::error::Result<()> {
        let e = value.replace('^', "^ ").replace("\r\n", "^M^J").replace('\r', "^M").replace('\n', "^J").replace('\t', "^I");
        self.sref(code, &e); Ok(())
    }
    fn write_byte(&mut self, code: i32, value: u8) -> acadrust::error::Result<()> { self.num(code, value as f64); Ok(()) }
    fn write_i16(&mut self, code: i32, value: i16) -> acadrust::error::Result<()> { self.num(code, value as f64); Ok(()) }
    fn write_i32(&mut self, code: i32, value: i32) -> acadrust::error::Result<()> { self.num(code, value as f64); Ok(()) }
    fn write_i64(&mut self, code: i32, value: i64) -> acadrust::error::Result<()> { self.num(code, value as f64); Ok(()) }
    fn write_double(&mut self, code: i32, value: f64) -> acadrust::error::Result<()> { self.num(code, if value.is_finite() { value } else { 0.0 }); Ok(()) }
    fn write_bool(&mut self, code: i32, value: bool) -> acadrust::error::Result<()> { self.num(code, if value { 1.0 } else { 0.0 }); Ok(()) }
    fn write_handle(&mut self, code: i32, handle: Handle) -> acadrust::error::Result<()> { self.codes.push(code as i16); self.kinds.push(2); self.nums.push(handle.value() as f64); Ok(()) }
    fn write_binary(&mut self, code: i32, data: &[u8]) -> acadrust::error::Result<()> {
        const H: &[u8; 16] = b"0123456789ABCDEF"; let mut s = String::with_capacity(data.len() * 2);
        for b in data { s.push(H[(b >> 4) as usize] as char); s.push(H[(b & 15) as usize] as char); }
        self.sref(code, &s); Ok(())
    }
    fn flush(&mut self) -> acadrust::error::Result<()> { Ok(()) }
}
pub fn dwg_to_mdc(dwg: &[u8], failsafe: bool) -> Result<Vec<u8>, String> {
    let mut o = acadrust::DwgReadOptions::default();
    o.failsafe = failsafe;
    let mut r = acadrust::DwgReader::from_stream_with_options(Cursor::new(dwg.to_vec()), o);
    let doc = r.read().map_err(|e| e.to_string())?;
    unsafe { COUNT = doc.entities().count(); }
    let mut m = Mdc::new(unsafe { COUNT } + 64);
    MdcDxfWriter::new(&doc).write_with_stream(&mut m).map_err(|e| e.to_string())?;
    drop(doc);
    Ok(m.finish())
}
#[no_mangle] pub extern "C" fn mdwg_to_mdc(p: *const u8, n: usize, failsafe: i32) -> i32 {
    let input = unsafe { std::slice::from_raw_parts(p, n) };
    unsafe { match dwg_to_mdc(input, failsafe != 0) { Ok(v) => { OUT = v; 0 } Err(e) => { ERR = e.into_bytes(); 1 } } }
}
