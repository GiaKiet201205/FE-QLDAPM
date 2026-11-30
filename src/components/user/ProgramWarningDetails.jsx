import {
  isLowerTarget, warningProgramName, warningTargets,
} from '../../features/user/programWarnings';
import { displayWarningText } from '../../features/user/displayMessages.js';

function ClassSummary({ heading, name, code, targets }) {
  const targetsForClass = warningTargets(targets);
  return (
    <div className="min-w-0 rounded-lg border border-amber-200 bg-white p-3">
      <p className="!m-0 text-xs font-semibold uppercase tracking-wide text-amber-800">{heading}</p>
      <strong className="mt-1 block text-sm leading-6 text-slate-800">{name || code}</strong>
      <p className="!my-1 break-all text-xs text-slate-500">Mã lớp: {code}</p>
      <div className="mt-2 space-y-1">
        {targetsForClass.map(target => (
          <p key={target.type} className="!m-0 flex flex-wrap justify-between gap-x-2 text-xs leading-5 text-amber-950">
            <span>{target.label}</span><strong>{target.value}</strong>
          </p>
        ))}
        {!targetsForClass.length && (
          <p className="!m-0 text-xs text-amber-900">Lớp chưa được thiết lập mục tiêu cụ thể.</p>
        )}
      </div>
    </div>
  );
}
export default function ProgramWarningDetails({ warnings = [] }) {
  return (
    <div className="space-y-3">
      {warnings.map((warning, index) => {
        if (typeof warning === 'string') {
          return <p key={index} className="!m-0 text-sm leading-6 text-amber-900">{displayWarningText(warning)}</p>;
        }
        return (
          <div key={warning.acknowledgement || index} className="space-y-3">
            <p className="!m-0 text-sm leading-6 text-amber-950">
              Bạn đang theo học một lớp thuộc chương trình {warningProgramName(warning.programId)}. Hãy xem lại mục tiêu trước khi đăng ký thêm.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <ClassSummary heading="Lớp đang theo học" name={warning.currentClassName} code={warning.currentClassCode} targets={warning.currentTargets} />
              <ClassSummary heading="Lớp muốn đăng ký" name={warning.newClassName} code={warning.newClassCode} targets={warning.newTargets} />
            </div>
            {isLowerTarget(warning) && (
              <p className="!m-0 text-sm leading-6 text-amber-900">
                Lớp mới có ít nhất một mục tiêu thấp hơn lớp hiện tại. Hãy cân nhắc sự phù hợp với lộ trình học tập của bạn.
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
