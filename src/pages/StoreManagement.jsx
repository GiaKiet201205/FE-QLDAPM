import { useEffect, useState } from 'react';
import { storeApi } from '../services/storeApi';
import { coursePrice } from '../data/userCourses';
import './store-management.css';
import Modal from "../components/ui/Modal";
import Button from "../components/ui/Button";
import ConfirmActionModal from "../components/ui/ConfirmActionModal";
import ProgramWarningDetails from '../components/user/ProgramWarningDetails';
import { warningAcknowledgements } from '../features/user/programWarnings';

export default function StoreManagement(){
 const [data,setData]=useState(null);const [tab,setTab]=useState('courses');const [error,setError]=useState('');const [notice,setNotice]=useState('');const [pending,setPending]=useState(false);const [retry,setRetry]=useState(0);
 const [action, setAction] = useState(null);
 const [orderFilter,setOrderFilter]=useState('all');const [orderPage,setOrderPage]=useState(0);const [userSearch,setUserSearch]=useState('');
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date());
 const [courseId,setCourseId]=useState('');const [classId,setClassId]=useState('');
 useEffect(()=>{let active=true;Promise.all([storeApi.adminCatalog(),storeApi.adminOrders(orderPage,orderFilter),storeApi.consultations(),storeApi.studentAccounts()]).then(([catalog,orderResult,consultations,users])=>{if(active){setData({...catalog,orders:orderResult.items,ordersTotal:orderResult.total,consultations,users});setError('');}}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[retry,orderPage,orderFilter]);
 async function save(request) {
  if (pending) return false;

  setPending(true);
  setError("");
  setNotice("");

  try {
    await request();

    setNotice(
      "Đã lưu. Website sẽ đọc dữ liệu mới khi tải trang hoặc quay lại cửa sổ.",
    );

    setRetry((n) => n + 1);

    return true;
  } catch (e) {
    setError(e.message);
    return false;
  } finally {
    setPending(false);
  }
 }
 function openAction(nextAction) {
  if (pending) return;

  setError("");
  setAction(nextAction);
}

function closeAction() {
  if (pending) return;

  setAction(null);
  setError("");
}

async function finishAction(request) {
  const success = await save(request);

  if (success) {
    setAction(null);
  }
}

async function confirmOrder(order) {
  if (pending) return;

  setPending(true);
  setError("");

  try {
    const warnings =
      await storeApi.adminEnrollmentWarnings(order.id);

    setAction({
      kind: "confirm",
      order,
      warnings,
    });
  } catch (e) {
    setError(e.message);
  } finally {
    setPending(false);
  }
}

function receiveOrder(order) {
  openAction({
    kind: "receive",
    order,
  });
}

function rejectOrder(order) {
  openAction({
    kind: "reject",
    order,
  });
}

function changeUserStatus(user) {
  openAction({
    kind: "account",
    user,
  });
}

async function submitAction(event) {
  event.preventDefault();

  if (!action || pending) return;

  const form = Object.fromEntries(
    new FormData(event.currentTarget),
  );

  const order = action.order;

  if (action.kind === "confirm") {
    const warnings = action.warnings ?? [];

    if (
      warnings.length > 0 &&
      form.acceptWarnings !== "on"
    ) {
      setError("Vui lòng xác nhận cảnh báo ghi danh.");
      return;
    }

    const requiresDetails =
      order.paymentStatus !== "PAID" ||
      order.reviewRequired;

    if (!requiresDetails) {
      await finishAction(() =>
        storeApi.confirm(
          order.id,
          warnings.length > 0
            ? {
                paymentDueDate: today,
                note: "Xác nhận cảnh báo ghi danh",
                reactivate: false,
                acknowledgedWarnings: warningAcknowledgements(warnings),
              }
            : undefined,
        ),
      );

      return;
    }

    if (
      !form.paymentDueDate ||
      form.paymentDueDate < today
    ) {
      setError("Hạn đóng học phí không hợp lệ.");
      return;
    }

    if (!form.note?.trim()) {
      setError("Vui lòng nhập lý do xác nhận.");
      return;
    }

    if (
      order.reviewRequired &&
      form.reactivate !== "on"
    ) {
      setError(
        "Vui lòng xác nhận kích hoạt lại hồ sơ bảo lưu.",
      );
      return;
    }

    await finishAction(() =>
      storeApi.confirm(order.id, {
        paymentDueDate: form.paymentDueDate,
        note: form.note.trim(),
        reactivate:
          Boolean(order.reviewRequired) &&
          form.reactivate === "on",
        acknowledgedWarnings: warningAcknowledgements(warnings),
      }),
    );

    return;
  }

  if (action.kind === "receive") {
    if (
      !["CASH", "BANK_TRANSFER"].includes(form.method)
    ) {
      setError("Phương thức thanh toán không hợp lệ.");
      return;
    }

    if (!form.reference?.trim()) {
      setError("Vui lòng nhập mã biên nhận.");
      return;
    }

    if (form.received !== "on") {
      setError("Vui lòng xác nhận đã thực nhận học phí.");
      return;
    }

    await finishAction(() =>
      storeApi.receive(order.id, {
        method: form.method,
        reference: form.reference.trim(),
        amount: order.amount,
      }),
    );
  }
}
 function saveCourse(e){e.preventDefault();const f=Object.fromEntries(new FormData(e.currentTarget));save(()=>{const body={...f,price:f.price===''?null:Number(f.price),weeks:f.weeks===''?null:Number(f.weeks),lessons:Number(f.lessons),outcomes:f.outcomes.split('\n').map(s=>s.trim()).filter(Boolean),syllabus:f.syllabus.split('\n').map(s=>s.trim()).filter(Boolean),published:f.published==='on',featured:f.featured==='on'};return courseId==='new'?storeApi.createCourse(body).then(result=>setCourseId(result.id)):storeApi.editCourse(courseId,body);});}
 function saveClass(e){e.preventDefault();const f=Object.fromEntries(new FormData(e.currentTarget));save(()=>storeApi.editClass(classId,{...f,capacity:Number(f.capacity),open:f.open==='on'}));}
 
function renderAction() {
  if (!action) return null;

  const order = action.order;
  const user = action.user;

  // 1. Xác nhận từ chối đơn đăng ký
  if (action.kind === "reject") {
    return (
      <ConfirmActionModal
        title="Từ chối đăng ký"
        description="Bạn có chắc chắn muốn từ chối đơn đăng ký này không?"
        detail={
          <div className="space-y-2">
            <strong>{order.fullName}</strong>

            {order.items.map((item) => (
              <p key={item.id}>
                {item.title} · {item.classCode}
              </p>
            ))}

            <p>
              Học phí: {coursePrice(order.amount)}
            </p>
          </div>
        }
        confirmLabel="Từ chối đăng ký"
        destructive
        busy={pending}
        error={error}
        onClose={closeAction}
        onConfirm={() =>
          finishAction(() =>
            storeApi.reject(order.id),
          )
        }
      />
    );
  }

  // 2. Khóa hoặc mở khóa tài khoản
  if (action.kind === "account") {
    const locking = user.status === "ACTIVE";

    return (
      <ConfirmActionModal
        title={
          locking
            ? "Khóa tài khoản"
            : "Mở khóa tài khoản"
        }
        description={
          locking
            ? "Học viên sẽ không thể đăng nhập sau khi tài khoản bị khóa."
            : "Học viên sẽ được phép đăng nhập trở lại."
        }
        detail={
          <div className="space-y-1">
            <strong>
              {user.fullName || user.username}
            </strong>

            <p>Username: {user.username}</p>
            <p>Email: {user.email}</p>
          </div>
        }
        confirmLabel={
          locking ? "Khóa tài khoản" : "Mở khóa tài khoản"
        }
        destructive={locking}
        busy={pending}
        error={error}
        onClose={closeAction}
        onConfirm={() =>
          finishAction(() =>
            storeApi.setStudentAccountStatus(
              user.username,
              locking ? "LOCKED" : "ACTIVE",
            ),
          )
        }
      />
    );
  }

  const confirming = action.kind === "confirm";
  const warnings = action.warnings ?? [];

  const requiresDetails =
    order.paymentStatus !== "PAID" ||
    order.reviewRequired;

  const inputClass =
    "w-full rounded-md border border-slate-300 " +
    "bg-white px-3 py-2 text-sm outline-none " +
    "focus:border-[#173557] focus:ring-1 " +
    "focus:ring-[#173557]";

  const labelClass =
    "grid gap-1.5 text-sm font-medium text-slate-700";

  // 3. Form ghi danh hoặc thu học phí
  return (
    <Modal
      title={
        confirming
          ? "Xác nhận ghi danh"
          : "Xác nhận thu học phí"
      }
      maxWidth="max-w-xl"
      onClose={closeAction}
    >
      <form
        onSubmit={submitAction}
        className="space-y-4 text-sm"
      >
        {/* Thông tin đơn đăng ký */}
        <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-4">
          <p className="text-xs text-slate-500">
            Học viên
          </p>

          <strong className="block text-base">
            {order.fullName}
          </strong>

          <p className="text-xs text-slate-500">
            {order.username} · {order.email}
          </p>

          <div className="space-y-2 border-y border-slate-200 py-3">
            {order.items.map((item) => (
              <div key={item.id}>
                <p className="font-medium">
                  {item.title}
                </p>

                <p className="text-xs text-slate-500">
                  Mã lớp: {item.classCode}
                </p>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between gap-3">
            <span>Tổng học phí</span>

            <strong className="text-lg text-[#173557]">
              {coursePrice(order.amount)}
            </strong>
          </div>

          <p className="text-xs text-slate-500">
            Thanh toán:{" "}
            {order.paymentStatus === "PAID"
              ? "Đã thanh toán"
              : order.paymentStatus === "PENDING"
                ? "Chờ kết quả thanh toán"
                : "Chưa thanh toán"}
          </p>
        </div>

        {/* Cảnh báo cùng chương trình */}
        {confirming && warnings.length > 0 && (
          <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-4">
            <strong className="text-amber-900">
              Cảnh báo cùng chương trình đào tạo
            </strong>

            <div className="max-h-80 overflow-y-auto">
              <ProgramWarningDetails warnings={warnings} />
            </div>

            <label className="flex items-start gap-2 text-sm text-amber-900">
              <input
                type="checkbox"
                name="acceptWarnings"
                required
                disabled={pending}
                className="mt-1 accent-[#173557]"
              />

              Tôi đã kiểm tra và đồng ý tiếp tục ghi danh.
            </label>
          </div>
        )}

        {/* Hạn thanh toán và lý do ghi danh */}
        {confirming && requiresDetails && (
          <>
            <label className={labelClass}>
              Hạn đóng học phí *

              <input
                type="date"
                name="paymentDueDate"
                min={today}
                defaultValue={today}
                className={inputClass}
                required
                disabled={pending}
              />
            </label>

            <label className={labelClass}>
              Lý do xác nhận *

              <textarea
                name="note"
                rows={3}
                maxLength={500}
                className={inputClass}
                placeholder="Nhập lý do xác nhận ghi danh..."
                required
                disabled={pending}
              />
            </label>
          </>
        )}

        {/* Xác nhận kích hoạt hồ sơ bảo lưu */}
        {confirming && order.reviewRequired && (
          <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-4">
            <strong className="text-amber-900">
              Hồ sơ học viên đang bảo lưu
            </strong>

            <p className="text-xs leading-5 text-amber-800">
              Việc xác nhận sẽ kích hoạt lại hồ sơ học viên
              và ghi danh vào lớp mới. Các lớp bảo lưu cũ
              không tự động được khôi phục.
            </p>

            <label className="flex items-start gap-2 text-sm text-amber-900">
              <input
                type="checkbox"
                name="reactivate"
                className="mt-1 accent-[#173557]"
                required
                disabled={pending}
              />

              Đồng ý kích hoạt lại hồ sơ học viên.
            </label>
          </div>
        )}

        {/* Form xác nhận thu học phí */}
        {!confirming && (
          <>
            <label className={labelClass}>
              Phương thức thanh toán *

              <select
                name="method"
                defaultValue="CASH"
                className={inputClass}
                disabled={pending}
              >
                <option value="CASH">
                  Tiền mặt
                </option>

                <option value="BANK_TRANSFER">
                  Chuyển khoản ngân hàng
                </option>
              </select>
            </label>

            <label className={labelClass}>
              Mã biên nhận / Mã giao dịch *

              <input
                name="reference"
                className={inputClass}
                maxLength={100}
                placeholder="Nhập mã biên nhận hoặc mã chuyển khoản"
                required
                disabled={pending}
              />
            </label>

            <label className={labelClass}>
              Số tiền xác nhận

              <input
                value={coursePrice(order.amount)}
                readOnly
                className={
                  inputClass + " bg-slate-50 font-semibold"
                }
              />
            </label>

            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
              <label className="flex items-start gap-2 text-sm text-amber-900">
                <input
                  type="checkbox"
                  name="received"
                  required
                  disabled={pending}
                  className="mt-1 accent-[#173557]"
                />

                Tôi xác nhận trung tâm đã thực nhận đầy đủ
                số tiền học phí trên.
              </label>
            </div>
          </>
        )}

        {/* Hiển thị lỗi API */}
        {error && (
          <p
            role="alert"
            className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </p>
        )}

        {/* Nút thao tác */}
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <Button
            type="button"
            onClick={closeAction}
            disabled={pending}
          >
            Quay lại
          </Button>

          <Button
            type="submit"
            variant="primary"
            disabled={pending}
          >
            {pending
              ? "Đang xử lý..."
              : confirming
                ? "Xác nhận ghi danh"
                : "Xác nhận đã thu học phí"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

 const course=courseId==='new'?{id:'new',title:'',category:'',level:'',duration:'',lessons:0,target:'',entry:'',image:'/images/learning.jpg',price:null,description:'',outcomes:[],syllabus:[],published:true,featured:false}:data?.courses.find(c=>c.id===courseId);const cls=data?.classes.find(c=>c.id===classId);
return <><div className="gk-store-admin"><h1>Website bán khóa học</h1><p>Danh mục, lớp mở đăng ký, yêu cầu học viên và tư vấn dùng chung database với website.</p><nav>{[['courses','Khóa học'],['classes','Lớp mở đăng ký'],['orders','Đơn đăng ký'],['users','Tài khoản học viên'],['consultations','Tư vấn']].map(([id,title])=><button key={id} onClick={()=>setTab(id)} aria-pressed={tab===id}>{title}</button>)}</nav>{error&&<div role="alert"><p>{error}</p><button onClick={()=>setRetry(n=>n+1)}>Tải lại</button></div>}{notice&&<p role="status">{notice}</p>}{!data?<p>Đang tải...</p>:<>
 {tab==='courses'&&<><label>Khóa học<select value={courseId} onChange={e=>setCourseId(e.target.value)}><option value="">Chọn khóa học ({data.courses.length})</option><option value="new">+ Thêm khóa học</option>{data.courses.map(c=><option key={c.id} value={c.id}>{c.title} · {c.id}</option>)}</select></label>{course&&<form key={course.id+':'+retry} onSubmit={saveCourse}><div className="gk-store-admin-grid">{[['title','Tên khóa học',course.title],['category','Chứng chỉ',course.category],['level','Trình độ',course.level],['target','Mục tiêu',course.target],['entry','Đầu vào',course.entry],['image','Đường dẫn ảnh',course.image]].map(([name,label,value])=><label key={name}>{label}<input name={name} defaultValue={value} required={['title','category','image'].includes(name)} maxLength={name==='image'?500:name==='entry'?255:name==='level'?30:150}/></label>)}<label>Học phí (để trống nếu chưa công bố)<input type="number" min="0" max="999999999999" name="price" defaultValue={course.price??''}/></label><label>Số tuần<input name="weeks" type="number" min="0" max="260" defaultValue={parseInt(course.duration)||''}/></label><label>Số buổi<input name="lessons" type="number" min="0" max="2000" defaultValue={course.lessons}/></label></div><label>Mô tả<textarea name="description" defaultValue={course.description} maxLength={10000}/></label><label>Kết quả đầu ra (mỗi dòng một mục)<textarea name="outcomes" defaultValue={course.outcomes.join('\n')}/></label><label>Nội dung khóa học (mỗi dòng một mục)<textarea name="syllabus" defaultValue={course.syllabus.join('\n')}/></label><div className="gk-store-admin-checks"><label><input type="checkbox" name="published" defaultChecked={course.published}/>Hiển thị trên website khi khóa đang ACTIVE</label><label><input type="checkbox" name="featured" defaultChecked={course.featured}/>Nổi bật trên trang chủ</label></div><button disabled={pending}>{courseId==='new'?'Tạo khóa học':'Lưu khóa học'}</button><p>Ảnh có sẵn: /images/toeic.jpg, /images/ielts.jpg, /images/mos.jpg, /images/ic3.jpg, /images/learning.jpg.</p></form>}</>}
 {tab==='classes'&&<><p>Chỉ lớp READY, chưa qua ngày khai giảng và đã bật mở đăng ký mới xuất hiện trên web. Thay đổi ngày khai giảng trong mục quản lý lớp.</p><label>Lớp<select value={classId} onChange={e=>setClassId(e.target.value)}><option value="">Chọn lớp</option>{data.classes.map(c=><option key={c.id} value={c.id}>{c.code} · {c.date}</option>)}</select></label>{cls&&<form key={cls.id+':'+retry} onSubmit={saveClass}><div className="gk-store-admin-checks"><label><input type="checkbox" name="open" defaultChecked={cls.open}/>Mở đăng ký trên website</label></div><div className="gk-store-admin-grid"><label>Sĩ số tối đa<input type="number" name="capacity" min="1" max="1000" defaultValue={cls.capacity} required/></label><label>Hình thức<select name="mode" defaultValue={cls.mode}><option>Tại trung tâm</option><option>Trực tuyến</option></select></label><label>Địa điểm<input name="location" maxLength={255} defaultValue={cls.location}/></label><label>Lịch học (tự tổng hợp từ buổi học nếu có)<input name="time" maxLength={255} defaultValue={cls.time}/></label></div><p>Số chỗ còn lại (đã trừ học viên và đơn đang chờ): {cls.seats}. Thời khóa biểu thực tế được quản lý trong mục lớp học.</p><button disabled={pending}>Lưu lớp</button></form>}</>}
 {tab==='orders'&&<><p>Xác nhận sẽ ghi danh học viên vào danh sách lớp, áp dụng kiểm tra điều kiện và trùng lịch hiện có. Thao tác này không xác nhận đã thu tiền.</p><p>Công nợ trên trang hiện tại: {coursePrice(data.orders.filter(o=>o.status==='CONFIRMED'&&o.paymentStatus!=='PAID').reduce((sum,o)=>sum+Number(o.amount),0))}</p><label>Lọc đơn<select value={orderFilter} onChange={e=>{setOrderFilter(e.target.value);setOrderPage(0);}}><option value="all">Tất cả</option><option value="debt">Còn học phí</option><option value="overdue">Quá hạn</option><option value="review">Cần xử lý ngoại lệ</option></select></label>{!data.orders.length&&<p>Chưa có đơn đăng ký.</p>}{data.orders.map(o=><article key={o.id}><h2>{o.fullName} · {o.username}</h2><p>{o.email} · {o.phone} · {new Date(o.createdAt).toLocaleString('vi-VN')}</p><p>Mã đơn: {o.id}</p><ul>{o.items.map(i=><li key={i.id}>{i.title} · {i.classCode} · {coursePrice(i.amount)}</li>)}</ul><strong>{coursePrice(o.amount)}</strong><p>Thanh toán: {{PAID:'Đã thanh toán',PENDING:'Chờ kết quả',UNPAID:'Chưa thanh toán'}[o.paymentStatus]||'Chưa thanh toán'}</p>{o.fulfillmentError&&<p role="alert">{o.fulfillmentError}</p>}{o.reviewRequired&&<p>Hồ sơ đang bảo lưu, cần duyệt kích hoạt.</p>}{o.paymentDueDate&&<p>Hạn đóng: {o.paymentDueDate} {o.paymentStatus!=='PAID'&&o.paymentDueDate<today?' · Quá hạn':''}</p>}{o.confirmationNote&&<p>Lý do: {o.confirmationNote} · {o.confirmedBy}</p>}{o.paymentMethod&&<p>Phương thức: {o.paymentMethod} {o.receiptReference||''}</p>}{o.status==='CONFIRMED'&&o.paymentStatus!=='PAID'&&<button disabled={pending} onClick={()=>receiveOrder(o)}>Xác nhận đã thu học phí</button>}<p>{{PENDING:'Chờ xác nhận',CONFIRMED:'Đã xác nhận ghi danh',CANCELLED:'Đã hủy'}[o.status]}</p>{o.status==='PENDING'&&<><button disabled={pending} onClick={()=>confirmOrder(o)}>Xác nhận ghi danh</button> <button disabled={pending||o.paymentStatus==='PAID'} onClick={() => rejectOrder(o)}>Từ chối đăng ký</button></>}</article>)}<div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3"><span>Trang {orderPage+1} / {Math.max(1,Math.ceil((data.ordersTotal||0)/50))} · Tổng {data.ordersTotal||0} đơn</span><div className="flex gap-2"><button type="button" disabled={pending||orderPage===0} onClick={()=>setOrderPage(p=>Math.max(0,p-1))}>Trang trước</button><button type="button" disabled={pending||(orderPage+1)*50>=(data.ordersTotal||0)} onClick={()=>setOrderPage(p=>p+1)}>Trang tiếp</button></div></div></>}
 {tab==='users'&&<><label>Tìm tài khoản USER<input value={userSearch} onChange={e=>setUserSearch(e.target.value)}/></label>{data.users.filter(u=>[u.username,u.fullName,u.email,u.phone].some(v=>String(v??'').toLowerCase().includes(userSearch.toLowerCase()))).map(u=><article key={u.username}><h2>{u.fullName||u.username} · {u.username}</h2><p>{u.email} · {u.phone}</p><p>Tài khoản: {u.status} · Hồ sơ: {u.studentStatus||'Chưa liên kết'}</p><button disabled={pending} onClick={() => changeUserStatus(u)}>{u.status==='ACTIVE'?'Khóa tài khoản':'Mở khóa'}</button></article>)}</>}
 {tab==='consultations'&&<>{!data.consultations.length&&<p>Chưa có yêu cầu tư vấn.</p>}{data.consultations.map(c=><article key={c.id}><h2>{c.fullName||'Yêu cầu qua email'}</h2><p>{c.phone} · {c.email} · {c.category}</p><p style={{whiteSpace:'pre-wrap'}}>{c.message}</p><small>{new Date(c.createdAt).toLocaleString('vi-VN')}</small></article>)}</>}
 </>}</div>
    {renderAction()}
 </>;
}
