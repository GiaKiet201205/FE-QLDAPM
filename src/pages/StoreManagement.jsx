import { useEffect, useState } from 'react';
import { storeApi } from '../services/storeApi';
import { coursePrice } from '../data/userCourses';
import './store-management.css';

export default function StoreManagement(){
 const [data,setData]=useState(null);const [tab,setTab]=useState('courses');const [error,setError]=useState('');const [notice,setNotice]=useState('');const [pending,setPending]=useState(false);const [retry,setRetry]=useState(0);
 const [orderFilter,setOrderFilter]=useState('all');const [userSearch,setUserSearch]=useState('');
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date());
 const [courseId,setCourseId]=useState('');const [classId,setClassId]=useState('');
 useEffect(()=>{let active=true;Promise.all([storeApi.adminCatalog(),storeApi.adminOrders(),storeApi.consultations(),storeApi.studentAccounts()]).then(([catalog,orders,consultations,users])=>{if(active){setData({...catalog,orders,consultations,users});setError('');}}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[retry]);
 async function save(request){if(pending)return;setPending(true);setError('');setNotice('');try{await request();setNotice('Đã lưu. Website sẽ đọc dữ liệu mới khi tải trang hoặc quay lại cửa sổ.');setRetry(n=>n+1);}catch(e){setError(e.message);}finally{setPending(false);}}
 async function confirmOrder(o) {
    if (pending) return;

    setError("");

    try {
        const warnings =
        await storeApi.adminEnrollmentWarnings(o.id);

        if (warnings.length > 0) {
        const accepted = window.confirm(
            "CẢNH BÁO GHI DANH\n\n" +
            warnings.join("\n\n") +
            "\n\nBạn vẫn muốn xác nhận ghi danh?",
        );

        if (!accepted) return;
        }

        if (
        o.paymentStatus === "PAID" &&
        !o.reviewRequired
        ) {
        save(() =>
            storeApi.confirm(
            o.id,
            warnings.length
                ? {
                    paymentDueDate: today,
                    note: "Xác nhận cảnh báo ghi danh",
                    reactivate: false,
                    acknowledgedWarnings: warnings,
                }
                : undefined,
            ),
        );

        return;
        }

        const paymentDueDate = window.prompt(
        "Hạn đóng học phí (YYYY-MM-DD)",
        today,
        );

        if (!paymentDueDate) return;

        const note = window.prompt(
        "Lý do xác nhận ghi danh trước thu tiền / duyệt hồ sơ",
        );

        if (!note?.trim()) return;

        const reactivate = o.reviewRequired
        ? window.confirm(
            "Xác nhận kích hoạt lại hồ sơ bảo lưu?",
            )
        : false;

        if (o.reviewRequired && !reactivate) {
        return;
        }

        save(() =>
        storeApi.confirm(o.id, {
            paymentDueDate,
            note: note.trim(),
            reactivate,
            acknowledgedWarnings: warnings,
        }),
        );
    } catch (e) {
        setError(e.message);
    }
 }
 function receiveOrder(o){
  const method=window.prompt('Phương thức: CASH hoặc BANK_TRANSFER','CASH');if(!['CASH','BANK_TRANSFER'].includes(method))return;
  const reference=window.prompt('Mã biên nhận hoặc mã chuyển khoản');if(!reference?.trim())return;
  if(!window.confirm('Xác nhận đã thực nhận đủ '+coursePrice(o.amount)+'?'))return;
  save(()=>storeApi.receive(o.id,{method,reference:reference.trim(),amount:o.amount}));
 }
 function saveCourse(e){e.preventDefault();const f=Object.fromEntries(new FormData(e.currentTarget));save(()=>{const body={...f,price:f.price===''?null:Number(f.price),weeks:f.weeks===''?null:Number(f.weeks),lessons:Number(f.lessons),outcomes:f.outcomes.split('\n').map(s=>s.trim()).filter(Boolean),syllabus:f.syllabus.split('\n').map(s=>s.trim()).filter(Boolean),published:f.published==='on',featured:f.featured==='on'};return courseId==='new'?storeApi.createCourse(body).then(result=>setCourseId(result.id)):storeApi.editCourse(courseId,body);});}
 function saveClass(e){e.preventDefault();const f=Object.fromEntries(new FormData(e.currentTarget));save(()=>storeApi.editClass(classId,{...f,capacity:Number(f.capacity),open:f.open==='on'}));}
 const course=courseId==='new'?{id:'new',title:'',category:'',level:'',duration:'',lessons:0,target:'',entry:'',image:'/images/learning.jpg',price:null,description:'',outcomes:[],syllabus:[],published:true,featured:false}:data?.courses.find(c=>c.id===courseId);const cls=data?.classes.find(c=>c.id===classId);
 return <div className="gk-store-admin"><h1>Website bán khóa học</h1><p>Danh mục, lớp mở đăng ký, yêu cầu học viên và tư vấn dùng chung database với website.</p><nav>{[['courses','Khóa học'],['classes','Lớp mở đăng ký'],['orders','Đơn đăng ký'],['users','Tài khoản học viên'],['consultations','Tư vấn']].map(([id,title])=><button key={id} onClick={()=>setTab(id)} aria-pressed={tab===id}>{title}</button>)}</nav>{error&&<div role="alert"><p>{error}</p><button onClick={()=>setRetry(n=>n+1)}>Tải lại</button></div>}{notice&&<p role="status">{notice}</p>}{!data?<p>Đang tải...</p>:<>
 {tab==='courses'&&<><label>Khóa học<select value={courseId} onChange={e=>setCourseId(e.target.value)}><option value="">Chọn khóa học ({data.courses.length})</option><option value="new">+ Thêm khóa học</option>{data.courses.map(c=><option key={c.id} value={c.id}>{c.title} · {c.id}</option>)}</select></label>{course&&<form key={course.id+':'+retry} onSubmit={saveCourse}><div className="gk-store-admin-grid">{[['title','Tên khóa học',course.title],['category','Chứng chỉ',course.category],['level','Trình độ',course.level],['target','Mục tiêu',course.target],['entry','Đầu vào',course.entry],['image','Đường dẫn ảnh',course.image]].map(([name,label,value])=><label key={name}>{label}<input name={name} defaultValue={value} required={['title','category','image'].includes(name)} maxLength={name==='image'?500:name==='entry'?255:name==='level'?30:150}/></label>)}<label>Học phí (để trống nếu chưa công bố)<input type="number" min="0" max="999999999999" name="price" defaultValue={course.price??''}/></label><label>Số tuần<input name="weeks" type="number" min="0" max="260" defaultValue={parseInt(course.duration)||''}/></label><label>Số buổi<input name="lessons" type="number" min="0" max="2000" defaultValue={course.lessons}/></label></div><label>Mô tả<textarea name="description" defaultValue={course.description} maxLength={10000}/></label><label>Kết quả đầu ra (mỗi dòng một mục)<textarea name="outcomes" defaultValue={course.outcomes.join('\n')}/></label><label>Nội dung khóa học (mỗi dòng một mục)<textarea name="syllabus" defaultValue={course.syllabus.join('\n')}/></label><div className="gk-store-admin-checks"><label><input type="checkbox" name="published" defaultChecked={course.published}/>Hiển thị trên website khi khóa đang ACTIVE</label><label><input type="checkbox" name="featured" defaultChecked={course.featured}/>Nổi bật trên trang chủ</label></div><button disabled={pending}>{courseId==='new'?'Tạo khóa học':'Lưu khóa học'}</button><p>Ảnh có sẵn: /images/toeic.jpg, /images/ielts.jpg, /images/mos.jpg, /images/ic3.jpg, /images/learning.jpg.</p></form>}</>}
 {tab==='classes'&&<><p>Chỉ lớp READY, chưa qua ngày khai giảng và đã bật mở đăng ký mới xuất hiện trên web. Thay đổi ngày khai giảng trong mục quản lý lớp.</p><label>Lớp<select value={classId} onChange={e=>setClassId(e.target.value)}><option value="">Chọn lớp</option>{data.classes.map(c=><option key={c.id} value={c.id}>{c.code} · {c.date}</option>)}</select></label>{cls&&<form key={cls.id+':'+retry} onSubmit={saveClass}><div className="gk-store-admin-checks"><label><input type="checkbox" name="open" defaultChecked={cls.open}/>Mở đăng ký trên website</label></div><div className="gk-store-admin-grid"><label>Sĩ số tối đa<input type="number" name="capacity" min="1" max="1000" defaultValue={cls.capacity} required/></label><label>Hình thức<select name="mode" defaultValue={cls.mode}><option>Tại trung tâm</option><option>Trực tuyến</option></select></label><label>Địa điểm<input name="location" maxLength={255} defaultValue={cls.location}/></label><label>Lịch học (tự tổng hợp từ buổi học nếu có)<input name="time" maxLength={255} defaultValue={cls.time}/></label></div><p>Số chỗ còn lại (đã trừ học viên và đơn đang chờ): {cls.seats}. Thời khóa biểu thực tế được quản lý trong mục lớp học.</p><button disabled={pending}>Lưu lớp</button></form>}</>}
 {tab==='orders'&&<><p>Xác nhận sẽ ghi danh học viên vào danh sách lớp, áp dụng kiểm tra điều kiện và trùng lịch hiện có. Thao tác này không xác nhận đã thu tiền.</p><p>Công nợ trong danh sách: {coursePrice(data.orders.filter(o=>o.status==='CONFIRMED'&&o.paymentStatus!=='PAID').reduce((sum,o)=>sum+Number(o.amount),0))}</p><label>Lọc đơn<select value={orderFilter} onChange={e=>setOrderFilter(e.target.value)}><option value="all">Tất cả</option><option value="debt">Còn học phí</option><option value="overdue">Quá hạn</option><option value="review">Cần xử lý ngoại lệ</option></select></label>{!data.orders.length&&<p>Chưa có đơn đăng ký.</p>}{data.orders.filter(o=>orderFilter==='all'||(orderFilter==='debt'&&o.status==='CONFIRMED'&&o.paymentStatus!=='PAID')||(orderFilter==='overdue'&&o.status==='CONFIRMED'&&o.paymentStatus!=='PAID'&&o.paymentDueDate&&o.paymentDueDate<today)||(orderFilter==='review'&&(o.fulfillmentError||o.reviewRequired))).map(o=><article key={o.id}><h2>{o.fullName} · {o.username}</h2><p>{o.email} · {o.phone} · {new Date(o.createdAt).toLocaleString('vi-VN')}</p><p>Mã đơn: {o.id}</p><ul>{o.items.map(i=><li key={i.id}>{i.title} · {i.classCode} · {coursePrice(i.amount)}</li>)}</ul><strong>{coursePrice(o.amount)}</strong><p>Thanh toán: {{PAID:'Đã thanh toán',PENDING:'Chờ kết quả',UNPAID:'Chưa thanh toán'}[o.paymentStatus]||'Chưa thanh toán'}</p>{o.fulfillmentError&&<p role="alert">{o.fulfillmentError}</p>}{o.reviewRequired&&<p>Hồ sơ đang bảo lưu, cần duyệt kích hoạt.</p>}{o.paymentDueDate&&<p>Hạn đóng: {o.paymentDueDate} {o.paymentStatus!=='PAID'&&o.paymentDueDate<today?' · Quá hạn':''}</p>}{o.confirmationNote&&<p>Lý do: {o.confirmationNote} · {o.confirmedBy}</p>}{o.paymentMethod&&<p>Phương thức: {o.paymentMethod} {o.receiptReference||''}</p>}{o.status==='CONFIRMED'&&o.paymentStatus!=='PAID'&&<button disabled={pending} onClick={()=>receiveOrder(o)}>Xác nhận đã thu học phí</button>}<p>{{PENDING:'Chờ xác nhận',CONFIRMED:'Đã xác nhận ghi danh',CANCELLED:'Đã hủy'}[o.status]}</p>{o.status==='PENDING'&&<><button disabled={pending} onClick={()=>confirmOrder(o)}>Xác nhận ghi danh</button> <button disabled={pending||o.paymentStatus==='PAID'} onClick={()=>save(()=>storeApi.reject(o.id))}>Từ chối đăng ký</button></>}</article>)}</>}
 {tab==='users'&&<><label>Tìm tài khoản USER<input value={userSearch} onChange={e=>setUserSearch(e.target.value)}/></label>{data.users.filter(u=>[u.username,u.fullName,u.email,u.phone].some(v=>String(v??'').toLowerCase().includes(userSearch.toLowerCase()))).map(u=><article key={u.username}><h2>{u.fullName||u.username} · {u.username}</h2><p>{u.email} · {u.phone}</p><p>Tài khoản: {u.status} · Hồ sơ: {u.studentStatus||'Chưa liên kết'}</p><button disabled={pending} onClick={()=>{if(window.confirm('Đổi trạng thái đăng nhập của '+u.username+'?'))save(()=>storeApi.setStudentAccountStatus(u.username,u.status==='ACTIVE'?'LOCKED':'ACTIVE'));}}>{u.status==='ACTIVE'?'Khóa tài khoản':'Mở khóa'}</button></article>)}</>}
 {tab==='consultations'&&<>{!data.consultations.length&&<p>Chưa có yêu cầu tư vấn.</p>}{data.consultations.map(c=><article key={c.id}><h2>{c.fullName||'Yêu cầu qua email'}</h2><p>{c.phone} · {c.email} · {c.category}</p><p style={{whiteSpace:'pre-wrap'}}>{c.message}</p><small>{new Date(c.createdAt).toLocaleString('vi-VN')}</small></article>)}</>}
 </>}</div>;
}
