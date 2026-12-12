'use client';

import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Plus,
  PlusCircle,
  Save,
  Trash2,
} from 'lucide-react';
import { ASSIGNABLE_WORKFLOW_ROLES, ROLE_LABELS } from '@/lib/roles';
import type { RoleCode, WorkflowRoute, WorkflowStepConfig } from '@/types/database';

interface AdminWorkflowsClientProps {
  initialWorkflows: WorkflowRoute[];
}

export function AdminWorkflowsClient({
  initialWorkflows,
}: AdminWorkflowsClientProps) {
  const [workflows, setWorkflows] = useState<WorkflowRoute[]>(initialWorkflows);
  const [selectedId, setSelectedId] = useState<string>(initialWorkflows[0]?.id || 'new');

  const activeWf = workflows.find((w) => w.id === selectedId) || null;

  const [name, setName] = useState(activeWf?.name || 'เส้นทางอนุมัติเอกสารใหม่');
  const [docType, setDocType] = useState(activeWf?.document_type || 'IEP');
  const [allowAllSubmit, setAllowAllSubmit] = useState(activeWf?.allow_all_submit ?? true);
  const [allowOwnerCrud, setAllowOwnerCrud] = useState(activeWf?.allow_owner_crud ?? true);
  const [steps, setSteps] = useState<WorkflowStepConfig[]>(
    activeWf?.steps || [
      {
        step_order: 1,
        role_code: 'teacher',
        role_name_th: 'ครู',
        rule: 'ต้องลากวางลายเซ็นบน PDF',
      },
      {
        step_order: 2,
        role_code: 'director',
        role_name_th: 'ผู้อำนวยการ',
        rule: 'ลงนามอนุมัติขั้นสุดท้าย',
      },
    ]
  );

  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function selectWorkflow(wf: WorkflowRoute) {
    setSelectedId(wf.id);
    setName(wf.name);
    setDocType(wf.document_type);
    setAllowAllSubmit(wf.allow_all_submit);
    setAllowOwnerCrud(wf.allow_owner_crud);
    setSteps(wf.steps || []);
    setError(null);
  }

  function startCreateWorkflow() {
    setSelectedId('new');
    setName('เส้นทางอนุมัติเอกสารวิชาการใหม่');
    setDocType('IEP');
    setAllowAllSubmit(true);
    setAllowOwnerCrud(true);
    setSteps([
      {
        step_order: 1,
        role_code: 'teacher',
        role_name_th: 'ครู',
        rule: 'ต้องลากวางลายเซ็นบน PDF',
      },
      {
        step_order: 2,
        role_code: 'homeroom_lead',
        role_name_th: 'หัวหน้าห้องเรียน',
        rule: 'ต้องลากวางลายเซ็นบน PDF',
      },
      {
        step_order: 3,
        role_code: 'director',
        role_name_th: 'ผู้อำนวยการ',
        rule: 'ลงนามอนุมัติขั้นสุดท้าย',
      },
    ]);
    setError(null);
  }

  function moveStep(idx: number, dir: 'up' | 'down') {
    const target = dir === 'up' ? idx - 1 : idx + 1;
    if (target < 0 || target >= steps.length) return;
    const copy = [...steps];
    const tmp = copy[idx];
    copy[idx] = copy[target];
    copy[target] = tmp;
    setSteps(copy.map((s, i) => ({ ...s, step_order: i + 1 })));
  }

  function removeStep(idx: number) {
    if (steps.length <= 1) return;
    setSteps(
      steps
        .filter((_, i) => i !== idx)
        .map((s, i) => ({ ...s, step_order: i + 1 }))
    );
  }

  function updateStepRole(idx: number, roleCode: RoleCode) {
    setSteps((prev) =>
      prev.map((s, i) =>
        i === idx
          ? { ...s, role_code: roleCode, role_name_th: ROLE_LABELS[roleCode] || roleCode }
          : s
      )
    );
  }

  function addStep() {
    setSteps((prev) => [
      ...prev,
      {
        step_order: prev.length + 1,
        role_code: 'teacher',
        role_name_th: 'ครู',
        rule: 'ต้องลากวางลายเซ็นบน PDF',
      },
    ]);
  }

  async function handleSave() {
    setBusy(true);
    setError(null);
    try {
      if (selectedId === 'new') {
        const res = await fetch('/api/admin/workflows', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name,
            document_type: docType,
            allow_all_submit: allowAllSubmit,
            allow_owner_crud: allowOwnerCrud,
            steps,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'สร้างเส้นทางอนุมัติไม่สำเร็จ');
        setWorkflows((prev) => [...prev, data.workflow]);
        setSelectedId(data.workflow.id);
        setToast(`สร้างเส้นทาง "${data.workflow.name}" เรียบร้อยแล้ว`);
      } else {
        const res = await fetch(`/api/admin/workflows/${selectedId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name,
            document_type: docType,
            allow_all_submit: allowAllSubmit,
            allow_owner_crud: allowOwnerCrud,
            steps,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'บันทึกไม่สำเร็จ');
        setWorkflows((prev) =>
          prev.map((w) => (w.id === selectedId ? data.workflow : w))
        );
        setToast(`บันทึกเส้นทาง "${data.workflow.name}" เรียบร้อยแล้ว`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-lg">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            จัดการลำดับขั้นตอน Workflow
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            กำหนดเส้นทางอนุมัติการลงนามเอกสารวิชาการ เพิ่ม-ลด หรือสลับลำดับตำแหน่งผู้เซ็นได้เฉพาะผู้ดูแลระบบเพียงผู้เดียว
          </p>
        </div>

        <button
          type="button"
          onClick={startCreateWorkflow}
          className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change shrink-0"
        >
          <Plus className="w-[18px] h-[18px]" />
          <span className="font-label text-label-lg">สร้างเส้นทางอนุมัติใหม่</span>
        </button>
      </div>

      {toast && (
        <div className="px-gutter-lg py-gutter-md rounded border border-light-success bg-light-success-container text-light-on-success-container flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <CheckCircle2 className="w-5 h-5" />
            <span className="font-body text-body-md">{toast}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="font-label text-label-md underline"
          >
            ปิด
          </button>
        </div>
      )}

      {error && (
        <div className="px-gutter-lg py-gutter-md rounded border border-light-error bg-light-error-container text-light-on-error-container font-body text-body-md">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
        {/* Left Sidebar: Existing Workflows */}
        <section
          aria-label="รายการเส้นทางอนุมัติทั้งหมด"
          className="lg:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md"
        >
          <h2 className="font-title text-title-md text-light-on-surface border-b border-light-outline-variant pb-gutter-sm">
            เส้นทางอนุมัติที่เปิดใช้งาน ({workflows.length})
          </h2>

          <div className="flex flex-col gap-gutter-sm">
            {workflows.map((wf) => {
              const active = wf.id === selectedId;
              return (
                <button
                  key={wf.id}
                  type="button"
                  onClick={() => selectWorkflow(wf)}
                  className={
                    active
                      ? 'text-left p-gutter-md rounded bg-light-surface-container-low border border-light-primary flex flex-col gap-gutter-xs'
                      : 'text-left p-gutter-md rounded bg-light-surface-container-lowest border border-light-outline-variant hover:bg-light-surface-container-low flex flex-col gap-gutter-xs'
                  }
                >
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <span className="font-label text-label-lg text-light-on-surface">
                      {wf.name}
                    </span>
                    <span className="font-label text-label-md px-gutter-sm py-0.5 rounded-sm bg-light-success-container text-light-on-success-container shrink-0">
                      {wf.is_active ? 'ใช้งานอยู่' : 'ปิด'}
                    </span>
                  </div>
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    {(wf.steps || []).map((s) => s.role_name_th).join(' → ')}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right Panel: Step Sequence Builder */}
        <section
          aria-label="ปรับแต่งลำดับขั้นตอน"
          className="lg:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col gap-gutter-lg"
        >
          <header className="flex flex-col gap-gutter-md border-b border-light-outline-variant pb-gutter-md">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
              <div className="sm:col-span-2 flex flex-col gap-gutter-xs">
                <label
                  htmlFor="wf-name-input"
                  className="font-label text-label-md text-light-on-surface-variant"
                >
                  ชื่อเส้นทางอนุมัติ Workflow
                </label>
                <input
                  id="wf-name-input"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant font-title text-title-md text-light-on-surface focus:border-light-primary focus:outline-none"
                />
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="wf-type-select"
                  className="font-label text-label-md text-light-on-surface-variant"
                >
                  ประเภทเอกสาร
                </label>
                <select
                  id="wf-type-select"
                  value={docType}
                  onChange={(e) => setDocType(e.target.value)}
                  className="px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                >
                  <option value="IEP">IEP</option>
                  <option value="IIP">IIP</option>
                  <option value="นิเทศ IIP">นิเทศ IIP</option>
                  <option value="เยี่ยมบ้าน">เยี่ยมบ้าน</option>
                  <option value="บันทึกข้อความ">บันทึกข้อความ</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={addStep}
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest text-light-primary border border-light-primary hover:bg-light-surface-container-low"
              >
                <PlusCircle className="w-[18px] h-[18px]" />
                <span className="font-label text-label-lg">เพิ่มขั้นตอน</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleSave}
                className="inline-flex items-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-60"
              >
                <Save className="w-[18px] h-[18px]" />
                <span className="font-label text-label-lg">
                  {busy ? 'กำลังบันทึก...' : 'บันทึกเส้นทางอนุมัติ'}
                </span>
              </button>
            </div>
          </header>

          <div className="bg-light-surface-container-low border border-light-outline-variant rounded p-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
            <span className="font-label text-label-md text-light-on-surface">
              สิทธิ์ผู้ใช้งานในเส้นทางอนุมัตินี้:
            </span>
            <div className="flex flex-wrap items-center gap-gutter-lg">
              <label className="inline-flex items-center gap-gutter-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowAllSubmit}
                  onChange={(e) => setAllowAllSubmit(e.target.checked)}
                  className="rounded border-light-outline text-light-primary focus:ring-0"
                />
                <span className="font-body text-body-sm text-light-on-surface">
                  บุคลากรที่ได้รับสิทธิ์ส่งเอกสารเข้าเส้นทางนี้ได้
                </span>
              </label>
              <label className="inline-flex items-center gap-gutter-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowOwnerCrud}
                  onChange={(e) => setAllowOwnerCrud(e.target.checked)}
                  className="rounded border-light-outline text-light-primary focus:ring-0"
                />
                <span className="font-body text-body-sm text-light-on-surface">
                  เจ้าของเอกสารแก้ไข/ลบเอกสารได้
                </span>
              </label>
            </div>
          </div>

          <div className="flex flex-col gap-gutter-md">
            {steps.map((step, idx) => (
              <div
                key={`${idx}-${step.role_code}`}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md p-gutter-md rounded bg-light-surface-container-low border border-light-outline-variant"
              >
                <div className="flex items-center gap-gutter-md flex-1">
                  <span className="font-label text-label-md w-7 h-7 rounded-full bg-light-primary text-light-on-primary inline-flex items-center justify-center shrink-0 tabular-nums">
                    {idx + 1}
                  </span>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-gutter-sm flex-1">
                    <select
                      value={step.role_code}
                      onChange={(e) => updateStepRole(idx, e.target.value as RoleCode)}
                      className="px-gutter-md py-gutter-xs rounded bg-light-surface-container-lowest border border-light-outline-variant font-label text-label-lg text-light-on-surface focus:border-light-primary focus:outline-none"
                    >
                      {ASSIGNABLE_WORKFLOW_ROLES.map((r) => (
                        <option key={r.code} value={r.code}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={step.rule}
                      onChange={(e) =>
                        setSteps((prev) =>
                          prev.map((s, i) => (i === idx ? { ...s, rule: e.target.value } : s))
                        )
                      }
                      className="flex-1 px-gutter-sm py-gutter-xs rounded bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-sm text-light-on-surface-variant"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-gutter-xs self-end sm:self-center">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveStep(idx, 'up')}
                    aria-label="เลื่อนขึ้น"
                    className="w-8 h-8 inline-flex items-center justify-center rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface disabled:opacity-40"
                  >
                    <ArrowUp className="w-[18px] h-[18px]" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === steps.length - 1}
                    onClick={() => moveStep(idx, 'down')}
                    aria-label="เลื่อนลง"
                    className="w-8 h-8 inline-flex items-center justify-center rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface disabled:opacity-40"
                  >
                    <ArrowDown className="w-[18px] h-[18px]" />
                  </button>
                  <button
                    type="button"
                    disabled={steps.length <= 1}
                    onClick={() => removeStep(idx)}
                    aria-label="ลบขั้นตอน"
                    className="w-8 h-8 inline-flex items-center justify-center rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-error hover:bg-light-error-container disabled:opacity-40"
                  >
                    <Trash2 className="w-[18px] h-[18px]" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
