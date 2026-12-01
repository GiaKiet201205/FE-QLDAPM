import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useAccountData } from '../../features/accounts/hooks/useAccountData';
import { useStore } from '../../features/storefront/useStore';
import { coursePrice } from '../../data/userCourses';
import { storeApi } from '../../services/storeApi';
import { paymentApi, openPayment } from '../../services/paymentApi';
import SocialConnections from '../../components/user/SocialConnections';
import UserProfileOverview from '../../components/user/UserProfileOverview';
import StoreStatus from '../../components/user/StoreStatus';
import { sameCourseProgram } from '../../features/user/courseClassState';
import ConfirmActionModal from "../../components/ui/ConfirmActionModal";

export default function UserProfile(){
 const {authUser}=useAccountData();const {orders,enrollments,privateLoading,privateError,refresh}=useStore();
 const [params,setParams]=useSearchParams();
 const focusCourse=params.get('course');
 const focusOrder=params.get('order');
 const shownEnrollments=focusCourse?enrollments.filter(e=>sameCourseProgram(e.courseId,focusCourse)):enrollments;
 const shownOrders=focusOrder?orders.filter(o=>o.id===focusOrder):orders;
 const [processing,setProcessing]=useState(null);
 const [cancelOrder, setCancelOrder] = useState(null);
 const [cancelError, setCancelError] = useState("");
 const [providers,setProviders]=useState({});
 useEffect(()=>{let active=true;paymentApi.providers().then(data=>{if(active)setProviders(data);}).catch(e=>toast.error(e.message));return()=>{active=false;};},[]);
 async function act(order, provider) {
    if (processing) return;

    // Mở Modal xác nhận khi người dùng muốn hủy đơn.
    if (!provider) {
        setCancelOrder(order);
        setCancelError("");
        return;
    }

    // Giữ nguyên luồng thanh toán.
    setProcessing(order.id);

    try {
        const status = await openPayment(
        order.id,
        provider,
        );

        if (status.paymentStatus === "PAID") {
        toast.success("Đã ghi nhận thanh toán.");
        }

        refresh();
    } catch (e) {
        toast.error(e.message);
    } finally {
        setProcessing(null);
    }
    }

    async function confirmCancelOrder() {
    if (!cancelOrder || processing) return;

    setProcessing(cancelOrder.id);
    setCancelError("");

    try {
        await storeApi.cancel(cancelOrder.id);

        toast.success("Đã hủy đơn đăng ký.");

        setCancelOrder(null);

        refresh();
    } catch (e) {
        setCancelError(
        e?.message || "Không thể hủy đơn đăng ký.",
        );
    } finally {
        setProcessing(null);
    }
    }

    function closeCancelOrder() {
    if (processing) return;

    setCancelOrder(null);
    setCancelError("");
 }
 const returnedOrder=params.get('payment');
 const returnedStoredOrder=orders.find(order=>order.id===returnedOrder);
 const storedPaid=returnedStoredOrder?.paymentStatus==='PAID';
 const storedOrderStatus=returnedStoredOrder?.status;
 const returnRequest=useRef(null);
 const [error,setError]=useState('');
 useEffect(()=>{
  if(!returnedOrder||!/^gk-[a-zA-Z0-9-]+$/.test(returnedOrder))return;
  let live=true;let timer;
  // Tham số trên URL chỉ xác định đơn cần đọc; kết quả thanh toán luôn lấy từ BE.
  // Dùng lại yêu cầu khi StrictMode chạy lại effect để chỉ hiện một toast.
  if(storedPaid){
   // Dữ liệu đơn đã xác nhận từ BE được ưu tiên hơn phản hồi chờ đã lưu trước đó.
   returnRequest.current={id:returnedOrder,promise:Promise.resolve({paymentStatus:'PAID',orderStatus:storedOrderStatus}),polls:0};
  }else if(returnRequest.current?.id!==returnedOrder){
   returnRequest.current={id:returnedOrder,promise:paymentApi.status(returnedOrder),polls:0};
  }
  function finish(){
   setParams(current=>{const next=new URLSearchParams(current);next.delete('payment');return next;},{replace:true});
  }
  function readResult(){returnRequest.current.promise.then(status=>{
   if(!live)return;
   refresh();
   // Đọc nhanh trạng thái trong thời gian ngắn nếu callback đang cập nhật dữ liệu.
   const waiting=status.attempt?.provider==='ZALOPAY'&&status.paymentStatus!=='PAID'
    &&['CREATING','PENDING'].includes(status.attempt.status)&&status.orderStatus!=='CANCELLED';
   if(waiting&&returnRequest.current.polls<5){
    timer=setTimeout(()=>{
     if(!live)return;
     returnRequest.current.polls+=1;
     returnRequest.current.promise=paymentApi.status(returnedOrder);
     readResult();
    },2000);
    return;
   }
   if(status.paymentStatus==='PAID'&&status.orderStatus==='CANCELLED')toast.warning('Đơn đã hủy nhưng thanh toán đã được ghi nhận. Vui lòng liên hệ trung tâm.');
   else if(status.paymentStatus==='PAID'&&status.orderStatus!=='CONFIRMED')toast.info('Đã nhận tiền, đang chờ xác nhận ghi danh.');
   else if(status.paymentStatus==='PAID')toast.success('Thanh toán thành công!');
   else if(status.orderStatus==='CANCELLED')toast.info('Đơn đăng ký đã hủy.');
   else if(status.attempt?.status==='FAILED')toast.error('Thanh toán chưa thành công.');
   else if(status.attempt?.status==='EXPIRED')toast.info('Phiên thanh toán đã hết hạn.');
   else toast.info('Đang chờ xác nhận thanh toán.');
   finish();
  }).catch(e=>{if(live){setError(e.message);refresh();finish();}});}
  readResult();
  return()=>{live=false;clearTimeout(timer);};
 },[returnedOrder,refresh,setParams,storedPaid,storedOrderStatus]);
 return <><div className="gk-profile mx-auto max-w-5xl space-y-5 px-5 py-8 lg:py-10"><h1 className="text-2xl font-semibold">Tài khoản của tôi</h1>
 <UserProfileOverview key={`profile-${authUser.username}`} account={authUser} courseCount={enrollments.filter(e=>e.status==='ACTIVE'&&['READY','RUNNING'].includes(e.classStatus)).length}/><SocialConnections key={`social-${authUser.username}`}/>
 <section id="my-classes" className="gk-social-connections" style={{scrollMarginTop:110}}><h2>{focusCourse?'Lớp học trong chương trình đã chọn':'Lớp học của tôi'}</h2>{focusCourse&&<Link to="/user/profile#my-classes">Xem tất cả lớp học</Link>}{privateLoading||privateError?<StoreStatus loading={privateLoading} error={privateError} retry={refresh}/>:!shownEnrollments.length?<p>Chưa có lớp được xác nhận ghi danh trong chương trình này.</p>:shownEnrollments.map(e=><article key={e.id} className="gk-info-box gk-mint"><h3>{e.title}</h3><p>Mã lớp: {e.classCode}</p><p>Trạng thái học viên: {
    e.status === "ACTIVE"
        ? "Đang ghi danh"
        : e.inactiveReason === "STUDENT_ON_LEAVE"
        ? "Đã bảo lưu, chưa khôi phục lớp"
        : "Ngừng ghi danh"
    } · Lớp: {{DRAFT:'Đang chuẩn bị',READY:'Sắp khai giảng',RUNNING:'Đang học',COMPLETED:'Đã hoàn thành',CLOSED:'Đã đóng'}[e.classStatus]||e.classStatus}</p>
    <p>Ngày ghi danh: {new Date(e.joinedAt).toLocaleDateString('vi-VN')}</p></article>)}
 </section>
 <section id="my-orders" className="gk-social-connections" style={{scrollMarginTop:110}}><h2>Đăng ký và khóa học của tôi</h2>{focusOrder&&<Link to="/user/profile#my-orders">Xem tất cả đơn</Link>}{error&&<p role="alert" className="gk-danger">{error}</p>}{privateLoading||privateError?<StoreStatus loading={privateLoading} error={privateError} retry={refresh}/>:!shownOrders.length?<p>Bạn chưa có đơn đăng ký. <Link to="/courses">Khám phá khóa học</Link></p>:shownOrders.map(order=><article key={order.id} className="gk-info-box gk-warm"><div className="gk-results-title"><time dateTime={order.createdAt}>{new Date(order.createdAt).toLocaleString('vi-VN')}</time><span className="gk-badge">{{PENDING:'Chờ xác nhận',CONFIRMED:'Đã xác nhận ghi danh',CANCELLED:'Đã hủy'}[order.status]}</span></div>{order.items.map(item=><div className="gk-results-title" key={item.id}><div><h3>{item.title}</h3><p>Mã lớp: {item.classCode}</p></div><strong>{coursePrice(item.amount)}</strong></div>)}<p>Tổng học phí đăng ký: <strong>{coursePrice(order.amount)}</strong></p><p className={order.status==='CANCELLED'&&order.paymentStatus!=='PAID'?'gk-payment-status is-cancelled':'gk-payment-status'}>Thanh toán: {order.paymentStatus==='PAID'?'Đã thanh toán':order.status==='CANCELLED'?'Đã hủy':({PENDING:'Chờ thanh toán',UNPAID:'Chưa thanh toán'}[order.paymentStatus]||'Chưa thanh toán')}</p>{order.fulfillmentError&&<p className="gk-auth-notice">{order.fulfillmentError}</p>}{order.reviewRequired&&<p>Trung tâm cần duyệt hồ sơ bảo lưu trước khi thanh toán.</p>}{order.deferredPayment&&order.status==='PENDING'&&<p className="gk-auth-notice">Đơn thanh toán sau đang chờ trung tâm xác nhận, chưa giữ chỗ. Bạn có thể thanh toán sau khi được xác nhận.</p>}{order.paymentDueDate&&order.paymentStatus!=='PAID'&&<p>Hạn đóng học phí: {order.paymentDueDate}</p>}{order.status!=='CANCELLED'&&order.paymentStatus!=='PAID'&&<div className="flex flex-wrap gap-2">{!order.reviewRequired&&(!order.deferredPayment||order.status==='CONFIRMED')&&Object.entries(providers).filter(([,v])=>v.enabled).map(([provider])=><button key={provider} className="gk-button" disabled={processing!==null} onClick={()=>act(order,provider)}>Thanh toán {provider}</button>)}{order.status==='PENDING'&&<button className="gk-button" disabled={processing!==null} onClick={()=>act(order,null)}>Hủy đăng ký</button>}</div>}
</article>)}</section></div>

{cancelOrder && (
  <ConfirmActionModal
    title="Xác nhận hủy đăng ký"
    description="Bạn có chắc chắn muốn hủy đơn đăng ký này? Chỗ đã giữ cho đơn đăng ký sẽ được giải phóng."
    detail={
      <div className="space-y-3">
        {cancelOrder.items.map((item) => (
          <div
            key={item.id}
            className="border-b border-slate-200 pb-2"
          >
            <strong className="block">
              {item.title}
            </strong>

            <p className="text-xs text-slate-500">
              Mã lớp: {item.classCode}
            </p>
          </div>
        ))}

        <div className="flex items-center justify-between gap-3">
          <span>Tổng học phí</span>

          <strong>
            {coursePrice(cancelOrder.amount)}
          </strong>
        </div>
      </div>
    }
    confirmLabel="Xác nhận hủy"
    destructive
    busy={processing !== null}
    error={cancelError}
    onClose={closeCancelOrder}
    onConfirm={confirmCancelOrder}
  />
)}

</>;
}

