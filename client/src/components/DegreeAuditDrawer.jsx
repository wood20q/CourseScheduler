import { useEffect, useRef, useState } from 'react';
import { canonicalizeCode } from '../utils/requirementEngine';

function formatGroupProgress(group) {
  if (group.type === 'all_of') {
    return `${group.earnedCount}/${group.requiredCount}`;
  }
  if (group.requiredCredits != null) {
    return `${group.earnedCredits}/${group.requiredCredits} cr`;
  }
  if (group.requiredCount != null) {
    return `${group.earnedCount}/${group.requiredCount}`;
  }
  return `${group.earnedCredits} cr`;
}

function DegreeAuditDrawer({
  audit,
  programsCatalog = [],
  catalogCourses = [],
  scheduledCourses = [],
  degreeOverrides = [],
  selectedProgramIds = [],
  expandedProgramId,
  programFocusRequest = null,
  onExpandProgram,
  onToggleProgram,
  onQuickAddCourse,
  onAddOverride,
  onRemoveOverride,
  onClose,
  isReadOnly = false
}) {
  const [localExpanded, setLocalExpanded] = useState({});
  const [lastHandledFocusSeq, setLastHandledFocusSeq] = useState(null);
  const programSectionRefs = useRef(new Map());

  if (programFocusRequest?.seq != null && programFocusRequest.seq !== lastHandledFocusSeq) {
    setLastHandledFocusSeq(programFocusRequest.seq);
    const targetId = programFocusRequest.programId;
    if (targetId && localExpanded[targetId] !== true) {
      setLocalExpanded((prev) => ({ ...prev, [targetId]: true }));
    }
  }

  useEffect(() => {
    const targetId = programFocusRequest?.programId;
    if (!targetId) return;
    const sectionEl = programSectionRefs.current.get(targetId);
    sectionEl?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, [programFocusRequest]);
  const defaultGened = programsCatalog.find((p) => p.type === 'gened');
  const catalogByCode = new Map(
    catalogCourses.map((c) => [canonicalizeCode(c.code), c])
  );

  const isProgramExpanded = (programId) => {
    if (localExpanded[programId] !== undefined) return localExpanded[programId];
    if (expandedProgramId) return expandedProgramId === programId;
    return true;
  };

  const toggleExpand = (programId) => {
    const next = !isProgramExpanded(programId);
    setLocalExpanded((prev) => ({ ...prev, [programId]: next }));
    if (onExpandProgram) onExpandProgram(next ? programId : null);
  };

  return (
    <aside className="degreeAuditDrawer" aria-label="Degree Audit">
      <div className="degreeAuditHeader">
        <div>
          <h2>Degree Audit</h2>
          <span
            className={`degreeStatusBadge ${audit.graduationReady ? 'ready' : 'remaining'}`}
          >
            {audit.overallStatus}
          </span>
        </div>
        <button
          type="button"
          className="btn-close-drawer"
          aria-label="Close Degree Audit"
          onClick={onClose}
        >
          ×
        </button>
      </div>

      <div className="degreeCreditsSummary">
        <span>
          Credits: <strong>{audit.totalCredits}</strong>
          {audit.totalCreditsMin != null ? ` / ${audit.totalCreditsMin} min` : ''}
        </span>
      </div>

      {audit.unknownProgramIds.length > 0 && (
        <div className="degreeUnknownWarning" role="alert">
          Unknown Degree Program ID(s): {audit.unknownProgramIds.join(', ')}
        </div>
      )}

      <div className="degreeProgramSelector">
        <h3>Degree Programs</h3>
        <div className="programSelectorChips">
          {programsCatalog.map((prog) => {
            const isSelected = selectedProgramIds.includes(prog.id);
            const isLockedGened = defaultGened && prog.id === defaultGened.id && isSelected;
            return (
              <button
                key={prog.id}
                type="button"
                className={`programSelectorChip ${isSelected ? 'selected' : ''}`}
                disabled={isReadOnly || isLockedGened}
                aria-pressed={isSelected}
                onClick={() => onToggleProgram(prog.id)}
              >
                {prog.name}
              </button>
            );
          })}
        </div>
      </div>

      <div className="degreeProgramsList">
        {audit.programs.map((program) => {
          const expanded = isProgramExpanded(program.id);
          return (
            <section
              key={program.id}
              ref={(el) => {
                if (el) {
                  programSectionRefs.current.set(program.id, el);
                } else {
                  programSectionRefs.current.delete(program.id);
                }
              }}
              className="degreeProgramAccordion"
            >
              <button
                type="button"
                className="degreeProgramAccordionHeader"
                aria-expanded={expanded}
                onClick={() => toggleExpand(program.id)}
              >
                <span className="accordionTitleGroup">
                  <span className="accordionChevron" aria-hidden="true">
                    {expanded ? '▾' : '▸'}
                  </span>
                  <span>{program.name}</span>
                </span>
                <span className={`programProgressPill ${program.status}`}>
                  {program.satisfiedGroupsCount}/{program.totalGroupsCount}
                </span>
              </button>

              {expanded && (
                <div className="degreeProgramGroups">
                  {program.groups.map((group) => (
                    <div key={group.id} className={`requirementGroupRow ${group.status}`}>
                      <div className="requirementGroupTop">
                        <strong>{group.name}</strong>
                        <span className="requirementGroupMeta">
                          <span className={`groupStatusTag ${group.isWaived ? 'waived' : group.status}`}>
                            {group.isWaived ? 'Waived' : group.status === 'satisfied' ? 'Satisfied' : 'Remaining'}
                          </span>
                          <span className="groupProgressText">{formatGroupProgress(group)}</span>
                        </span>
                      </div>

                      {group.matchedCourses && group.matchedCourses.length > 0 && (
                        <div className="matchedCoursesChips">
                          {group.matchedCourses.map((c) => (
                            <span key={c.key} className="matchedCourseChip">
                              {c.satisfiesCourse ? `${c.code} (${c.satisfiesCourse})` : c.code}
                            </span>
                          ))}
                        </div>
                      )}

                      {group.type === 'all_of' && Array.isArray(group.slots) && (
                        <div className="allOfSlotsList">
                          {group.slots.map((slot) => {
                            const quickAddTargets = !isReadOnly && slot.status === 'remaining'
                              ? slot.options.map((opt) => catalogByCode.get(opt)).filter(Boolean)
                              : [];
                            return (
                              <div key={slot.label} className={`allOfSlot ${slot.status}`}>
                                <span>{slot.label}</span>
                                <span className="slotActions">
                                  {quickAddTargets.map((target) =>
                                    onQuickAddCourse ? (
                                      <button
                                        key={target.code}
                                        type="button"
                                        className="btn-quick-add-course"
                                        onClick={() => onQuickAddCourse(target)}
                                      >
                                        + {target.code}
                                      </button>
                                    ) : null
                                  )}
                                  {!isReadOnly && slot.status === 'remaining' && onAddOverride && (
                                    <button
                                      type="button"
                                      className="btn-waive-slot"
                                      aria-label={`Waive ${slot.options[0]}`}
                                      onClick={() =>
                                        onAddOverride({
                                          programId: program.id,
                                          groupId: group.id,
                                          action: 'waive',
                                          targetCode: slot.options[0]
                                        })
                                      }
                                    >
                                      Waive
                                    </button>
                                  )}
                                  <span className="slotStatusLabel">
                                    {slot.isWaived ? 'Waived' : slot.status === 'satisfied' ? '✓' : 'Needed'}
                                  </span>
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {(() => {
                        const groupOverrides = degreeOverrides.filter(
                          (o) => o.programId === program.id && o.groupId === group.id
                        );
                        return (
                          <div className="groupOverridesArea">
                            {groupOverrides.map((ov) => (
                              <div key={ov.id} className="groupOverrideItem">
                                <span>
                                  {ov.action === 'waive'
                                    ? `Waived${ov.targetCode ? ` (${ov.targetCode})` : ''}${ov.note ? `: ${ov.note}` : ''}`
                                    : `Substituted: ${ov.sourceCode}${ov.targetCode ? ` → ${ov.targetCode}` : ''}${ov.note ? ` (${ov.note})` : ''}`}
                                </span>
                                {!isReadOnly && onRemoveOverride && (
                                  <button
                                    type="button"
                                    className="btn-remove-override"
                                    aria-label={`Remove override for ${group.name}`}
                                    onClick={() => onRemoveOverride(ov.id)}
                                  >
                                    Clear
                                  </button>
                                )}
                              </div>
                            ))}

                            {!isReadOnly && group.status !== 'satisfied' && onAddOverride && (
                              <div className="groupOverrideControls">
                                <button
                                  type="button"
                                  className="btn-waive-group"
                                  aria-label={`Waive ${group.name}`}
                                  onClick={() =>
                                    onAddOverride({
                                      programId: program.id,
                                      groupId: group.id,
                                      action: 'waive'
                                    })
                                  }
                                >
                                  Waive
                                </button>
                                {scheduledCourses.length > 0 && (
                                  <select
                                    aria-label={`Substitute course for ${group.name}`}
                                    defaultValue=""
                                    onChange={(e) => {
                                      const sourceCode = e.target.value;
                                      if (!sourceCode) return;
                                      onAddOverride({
                                        programId: program.id,
                                        groupId: group.id,
                                        action: 'substitute',
                                        sourceCode
                                      });
                                      e.target.value = '';
                                    }}
                                  >
                                    <option value="">Substitute...</option>
                                    {scheduledCourses.map((c) => (
                                      <option key={c.code} value={c.code}>
                                        {c.code} — {c.name || c.title}
                                      </option>
                                    ))}
                                  </select>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </aside>
  );
}

export default DegreeAuditDrawer;
