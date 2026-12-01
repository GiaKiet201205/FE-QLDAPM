import { useEffect, useMemo, useState } from "react";
import { studentApi } from "../services/studentApi";
import StudentsView from "../features/students/StudentsView";
import StudentFormModal from "../features/students/StudentFormModal";
import ConfirmActionModal from "../components/ui/ConfirmActionModal";
import AssignStudentsModal from "../features/students/AssignStudentsModal";
import { PAGE_SIZE, emptyForm } from "../features/students/studentConfig";
import {
  courseTargetDefinitions,
  canonicalCourseId,
  targetTypeLabels,
} from "../features/academic/targetEligibility";
import { useAcademicData } from "../features/academic/AcademicDataContext";
import Modal from "../components/ui/Modal";
import Button from "../components/ui/Button";

export default function Students({ role }) {
  const roleKey = role?.key ?? "ADMIN";
  const canManage = roleKey === "ADMIN";

  const {
    students,
    refreshData,
    classes,
    classStudents,
    studentTargets,
    studentResults,
    classTargetRequirements,
    courses: apiCourses,
    loadError,
    addStudent,
    updateStudent,
    deleteStudent,
    changeStudentStatus,
    getStudentClassEligibility,
    getClassStudentCandidates,
    assignStudentsToClass,
  } = useAcademicData();

  const targetDefinitions = useMemo(() => {
    const definitions = { ...courseTargetDefinitions };
    for (const course of apiCourses) {
      if (canonicalCourseId(course.id) !== course.id) continue;
      if (definitions[course.id]) continue;
      const courseClasses = new Set(classes.filter((cls) => cls.courseId === course.id).map((cls) => cls.id));
      const types = [...new Set([
        ...classTargetRequirements.filter((row) => courseClasses.has(row.classId)).map((row) => row.targetType),
        ...studentTargets.filter((row) => row.courseId === course.id).map((row) => row.targetType),
      ])];
      if (!types.length) continue;
      definitions[course.id] = {
        courseLabel: course.name,
        scaleNote: "Tiêu chí tùy chỉnh theo yêu cầu của lớp.",
        targets: types.map((type) => ({
          type,
          label: targetTypeLabels[type] ?? type,
          min: 0,
          max: undefined,
          step: "any",
        })),
      };
    }
    return definitions;
  }, [apiCourses, classes, classTargetRequirements, studentTargets]);

  const [selectedId, setSelectedId] = useState(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All Status");
  const [classFilter, setClassFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [tab, setTab] = useState("Overview");
  const [checked, setChecked] = useState([]);
  const [editing, setEditing] = useState(undefined);
  const [assigning, setAssigning] = useState(false);
  const [message, setMessage] = useState("");
  const [pendingAction, setPendingAction] = useState(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [linkingStudent, setLinkingStudent] = useState(null);
  const [linkUsername, setLinkUsername] = useState("");
  const [linkVerified, setLinkVerified] = useState(false);
  const [linkBusy, setLinkBusy] = useState(false);
  const [linkError, setLinkError] = useState("");

  const filtered = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return students.filter((student) => {
      const searchable =
        `${student.fullName} ${student.studentCode} ${student.email ?? ""} ${student.phone ?? ""}`.toLowerCase();

      const inClass =
        classFilter === "ALL" ||
        classStudents.some(
          (relation) =>
            relation.studentId === student.id &&
            relation.classId === classFilter &&
            relation.status === "ACTIVE",
        );

      return (
        searchable.includes(keyword) &&
        (status === "All Status" || student.status === status) &&
        inClass
      );
    });
  }, [students, search, status, classFilter, classStudents]);

  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => {
    const lastPage = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (page > lastPage) setPage(lastPage);
  }, [page, filtered.length]);
  const selected =
    students.find((student) => student.id === selectedId) ?? null;

  const selectedClasses = selected
    ? classStudents
        .filter(
          (relation) =>
            relation.studentId === selected.id,
        )
        .map((relation) => { const item=classes.find((item) => item.id === relation.classId); return item ? {...item,membershipStatus:relation.status,inactiveReason:relation.inactiveReason,inactivatedAt:relation.inactivatedAt} : null; })
        .filter(Boolean)
    : [];

  const selectedResults = selected
    ? studentResults.filter((result) => result.studentId === selected.id)
    : [];

  const allVisibleChecked =
    visible.length > 0 &&
    visible.every((student) => checked.includes(student.id));

  function resetPage() {
    setPage(1);
    setChecked([]);
  }

  function changeFilter(setter, value) {
    setter(value);
    resetPage();
  }

  function toggleOne(id) {
    setChecked((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id],
    );
  }

  function toggleAll() {
    setChecked((current) =>
      allVisibleChecked
        ? current.filter(
            (id) => !visible.some((student) => student.id === id),
          )
        : [...new Set([...current, ...visible.map((student) => student.id)])],
    );
  }

  function exportCsv() {
    const rows = checked.length
      ? students.filter((student) => checked.includes(student.id))
      : filtered;

    const csv = [
      ["Student Code", "Full Name", "Email", "Phone", "Status", "Classes"],
      ...rows.map((student) => {
        const classCodes = classStudents
          .filter(
            (relation) =>
              relation.studentId === student.id &&
              relation.status === "ACTIVE",
          )
          .map(
            (relation) =>
              classes.find((item) => item.id === relation.classId)?.classCode,
          )
          .filter(Boolean)
          .join("; ");

        return [
          student.studentCode,
          student.fullName,
          student.email ?? "",
          student.phone ?? "",
          student.status,
          classCodes,
        ];
      }),
    ]
      .map((row) =>
        row
          .map((value) => `"${String(value).replaceAll('"', '""')}"`)
          .join(","),
      )
      .join("\r\n");

    const url = URL.createObjectURL(
      new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "students.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function saveStudent(form) {
    const result = editing
      ? await updateStudent(editing.id, form)
      : await addStudent(form);

    if (!result.ok) throw new Error(result.reason || "Không thể lưu học sinh.");

    const id = editing?.id ?? result.student?.id;
    if (id) setSelectedId(id);
    setEditing(undefined);
    setTab("Overview");
    setMessage("");
  }

  function openLinkAccount() {
    if (!selected || !canManage) return;

    setLinkingStudent(selected);
    setLinkUsername("");
    setLinkVerified(false);
    setLinkError("");
  }

  function closeLinkAccount() {
    if (linkBusy) return;

    setLinkingStudent(null);
    setLinkUsername("");
    setLinkVerified(false);
    setLinkError("");
  }

  async function submitLinkAccount(event) {
    event.preventDefault();

    if (!linkingStudent || !canManage || linkBusy) return;

    const username = linkUsername.trim();

    if (!username || username.length > 50) {
      setLinkError("Vui lòng nhập username hợp lệ.");
      return;
    }

    if (!linkVerified) {
      setLinkError(
        "Vui lòng xác nhận đã kiểm tra danh tính và quyền sở hữu tài khoản.",
      );
      return;
    }

    setLinkBusy(true);
    setLinkError("");

    try {
      await studentApi.linkAccount(
        linkingStudent.id,
        username,
      );

      await refreshData();

      setMessage("Đã liên kết tài khoản USER.");
      setLinkingStudent(null);
      setLinkUsername("");
      setLinkVerified(false);
    } catch (e) {
      setLinkError(
        e?.message || "Không thể liên kết tài khoản.",
      );
    } finally {
      setLinkBusy(false);
    }
  }

  function handleDelete() {
    if (!selected || !canManage) return;
    setActionError("");
    setPendingAction({ kind: "delete", studentId: selected.id, studentName: selected.fullName });
  }

  function handleStatusChange(nextStatus) {
    if (!selected || !canManage) return;
    const activeClasses = classStudents.filter((membership) =>
      membership.studentId === selected.id && membership.status === "ACTIVE" &&
      classes.some((item) => item.id === membership.classId &&
        ["DRAFT", "READY", "RUNNING"].includes(item.status))
    ).length;
    setActionError("");
    setPendingAction({
      kind: "status", studentId: selected.id, studentName: selected.fullName,
      nextStatus, activeClasses,
    });
  }

  async function applyPendingAction() {
    if (!pendingAction || actionBusy) return;
    setActionBusy(true);
    setActionError("");
    try {
      const result = pendingAction.kind === "delete"
        ? await deleteStudent(pendingAction.studentId)
        : await changeStudentStatus(pendingAction.studentId, pendingAction.nextStatus);
      if (!result?.ok) throw new Error(result?.reason || "Không thể cập nhật học sinh.");
      if (pendingAction.kind === "delete") {
        setSelectedId(null);
        setChecked((current) => current.filter((id) => id !== pendingAction.studentId));
        setMessage("Đã xóa hồ sơ học sinh chưa có lịch sử học tập.");
      } else {
        const affected = result.deactivatedClassIds?.length ?? 0;
        setMessage(`Đã cập nhật trạng thái học sinh thành ${pendingAction.nextStatus}.` +
          (affected ? ` ${affected} quan hệ lớp đang học đã bị vô hiệu hóa; không tự khôi phục khi kích hoạt lại.` : ""));
      }
      setPendingAction(null);
    } catch (error) {
      setActionError(error?.message || "Thao tác không thành công.");
    } finally {
      setActionBusy(false);
    }
  }

  async function assignSelected(
    classId,
    acknowledgedWarnings = [],
  ) {
    const ids = checked.length
      ? checked
      : selected
        ? [selected.id]
        : [];

    const result = await assignStudentsToClass(
      ids,
      classId,
      acknowledgedWarnings,
    );
    if (!result.ok) throw new Error(result.reason || "Không thể thêm học sinh vào lớp.");
    setAssigning(false);
    setChecked([]);
    setMessage(`Đã thêm ${result.added} học sinh vào lớp.`);
    return true;
  }

  return (
    <>
      <StudentsView
        roleKey={roleKey}
        targetDefinitions={targetDefinitions}
        canManage={canManage}
        search={search}
        onSearch={(value) => changeFilter(setSearch, value)}
        status={status}
        onStatus={(value) => changeFilter(setStatus, value)}
        classFilter={classFilter}
        onClassFilter={(value) => changeFilter(setClassFilter, value)}
        classes={classes}
        classStudents={classStudents}
        onExport={exportCsv}
        onAdd={canManage ? () => setEditing(null) : undefined}
        onAssignSelected={
          canManage && (checked.length || selected)
            ? () => setAssigning(true)
            : undefined
        }
        onClearSelection={() => setChecked([])}
        message={message || loadError}
        visible={visible}
        selectedId={selectedId}
        checked={checked}
        onToggleAll={toggleAll}
        onToggleOne={toggleOne}
        onSelect={(id) => {
          setSelectedId(id);
          setTab("Overview");
          setMessage("");
        }}
        filteredCount={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPage={setPage}
        selected={selected}
        selectedClasses={selectedClasses}
        selectedResults={selectedResults}
        tab={tab}
        setTab={setTab}
        onCloseDetail={() => setSelectedId(null)}
        onEdit={
          canManage && selected
            ? () => {
                const targets = studentTargets
                  .filter((target) => target.studentId === selected.id)
                  .reduce((result, target) => {
                    result[target.courseId] = {
                      ...(result[target.courseId] ?? {}),
                      [target.targetType]: target.targetValue,
                    };
                    return result;
                  }, {});

                setEditing({
                  ...selected,
                  targets,
                });
              }
            : undefined
        }
        onChangeStatus={
          canManage && selected ? handleStatusChange : undefined
        }
        studentTargets={studentTargets}
        onLinkAccount={
          canManage && selected
            ? openLinkAccount
            : undefined
        }
        onDelete={canManage && selected ? handleDelete : undefined}
      />

      {linkingStudent && (
        <Modal
          title="Liên kết tài khoản USER"
          onClose={closeLinkAccount}
          maxWidth="max-w-lg"
        >
          <form
            onSubmit={submitLinkAccount}
            className="space-y-4 text-sm"
          >
            <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs text-slate-500">
                Hồ sơ học viên cần liên kết
              </p>

              <strong className="block text-base text-slate-900">
                {linkingStudent.fullName}
              </strong>

              <p>
                Mã học viên: {linkingStudent.studentCode}
              </p>

              <p>
                Email: {linkingStudent.email || "Chưa cập nhật"}
              </p>

              <p>
                Số điện thoại: {linkingStudent.phone || "Chưa cập nhật"}
              </p>
            </div>

            <label className="grid gap-2 font-medium">
              Username tài khoản USER *

              <input
                type="text"
                value={linkUsername}
                onChange={(event) => {
                  setLinkUsername(event.target.value);
                  setLinkVerified(false);
                  setLinkError("");
                }}
                maxLength={50}
                placeholder="Nhập username tài khoản USER"
                required
                disabled={linkBusy}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#173557] focus:ring-1 focus:ring-[#173557]"
              />
            </label>

            <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-3">
              <strong className="text-amber-900">
                Xác minh danh tính
              </strong>

              <p className="text-xs leading-5 text-amber-800">
                Chỉ liên kết tài khoản USER đã được xác minh
                thuộc đúng học viên này. Liên kết sai tài khoản
                có thể làm lộ thông tin học tập.
              </p>

              <label className="flex items-start gap-2 text-amber-900">
                <input
                  type="checkbox"
                  checked={linkVerified}
                  onChange={(event) =>
                    setLinkVerified(event.target.checked)
                  }
                  required
                  disabled={linkBusy}
                  className="mt-1 accent-[#173557]"
                />

                Tôi đã kiểm tra danh tính và quyền sở hữu
                tài khoản USER.
              </label>
            </div>

            {linkError && (
              <p
                role="alert"
                className="rounded-md bg-red-50 p-3 text-red-700"
              >
                {linkError}
              </p>
            )}

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
              <Button
                type="button"
                disabled={linkBusy}
                onClick={closeLinkAccount}
              >
                Quay lại
              </Button>

              <Button
                type="submit"
                variant="primary"
                disabled={
                  linkBusy ||
                  !linkUsername.trim() ||
                  !linkVerified
                }
              >
                {linkBusy
                  ? "Đang liên kết..."
                  : "Xác nhận liên kết"}
              </Button>
            </div>
          </form>
        </Modal>
      )}


      {pendingAction && (
        <ConfirmActionModal
          title={pendingAction.kind === "delete" ? "Xác nhận xóa hồ sơ học sinh" : "Xác nhận đổi trạng thái học sinh"}
          description={pendingAction.kind === "delete"
            ? "Chỉ có thể xóa vĩnh viễn hồ sơ chưa từng tham gia lớp hoặc có kết quả học tập."
            : pendingAction.nextStatus === "Active"
              ? "Kích hoạt lại hồ sơ không tự động khôi phục các lớp đã rời. Bạn cần thêm lại học sinh vào từng lớp."
              : `Thao tác này sẽ vô hiệu hóa ${pendingAction.activeClasses} quan hệ lớp đang học, nếu có. Khi kích hoạt lại, các quan hệ này không tự khôi phục.`}
          detail={pendingAction.kind === "delete"
            ? pendingAction.studentName
            : `${pendingAction.studentName} → ${pendingAction.nextStatus}`}
          confirmLabel={pendingAction.kind === "delete" ? "Xóa hồ sơ" : "Đổi trạng thái"}
          destructive={pendingAction.kind === "delete" || pendingAction.nextStatus !== "Active"}
          busy={actionBusy}
          error={actionError}
          onClose={() => { setPendingAction(null); setActionError(""); }}
          onConfirm={applyPendingAction}
        />
      )}

      {editing !== undefined && (
        <StudentFormModal
          student={editing}
          targetDefinitions={targetDefinitions}
          emptyForm={emptyForm}
          onClose={() => {
            setEditing(undefined);
            setMessage("");
          }}
          onSave={saveStudent}
        />
      )}

      {assigning && (
        <AssignStudentsModal
          studentIds={checked.length ? checked : [selected?.id].filter(Boolean)}
          students={students}
          classes={classes}
          classStudents={classStudents}
          getEligibility={getStudentClassEligibility}
          loadCandidates={getClassStudentCandidates}
          onClose={() => setAssigning(false)}
          onAssign={assignSelected}
        />
      )}
    </>
  );
}
