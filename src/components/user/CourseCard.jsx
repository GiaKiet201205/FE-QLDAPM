import { Link } from 'react-router-dom';
import { coursePrice } from '../../data/userCourses';
import { courseEntry, courseImage } from '../../data/storefront';

export function CourseArtwork({ course, large = false }) {
  return <img className={large ? 'gk-course-image gk-course-image-large' : 'gk-course-image'} src={courseImage(course)} alt={`Không gian học tập dành cho khóa ${course.title}`} loading="lazy" />;
}
export default function CourseCard({ course, registrationStatus = null, pendingOrderId = null }) {
  return <article className="gk-course-card">
    <Link to={`/courses/${course.id}`} aria-label={`Xem ${course.title}`}><CourseArtwork course={course} /></Link>
    <div className="gk-course-body"><span className="gk-badge">{course.category}</span><h3><Link to={`/courses/${course.id}`}>{course.title}</Link></h3>
      <p>{courseEntry(course)}</p><p>Tại trung tâm · {course.lessons} buổi · {course.duration}</p>
      <small>Học phí từ</small><strong className="gk-price">{coursePrice(course.price)}</strong>
      <div className="gk-course-card-actions">
        {registrationStatus ? (
          <>
            <Link className="gk-button gk-primary gk-button-wide" to={`/courses/${course.id}#classes`}>
              Xem lớp khác / Đăng ký thêm
            </Link>
            <Link className="gk-button gk-button-wide" to={registrationStatus==='pending' ? `/user/profile?order=${pendingOrderId}#my-orders` : `/user/profile?course=${course.id}#my-classes`}>
              {registrationStatus==='pending' ? 'Xem đơn đang chờ xác nhận' : 'Xem lớp đang học'}
            </Link>
          </>
        ) : (
          <Link className="gk-button gk-button-wide" to={`/courses/${course.id}`}>Xem chi tiết</Link>
        )}
      </div>
    </div>
  </article>;
}
