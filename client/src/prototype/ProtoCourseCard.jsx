/* PROTOTYPE ONLY — Multi-variant CourseCard for Requirement Satisfaction Badges (#59) */
import RequirementFlag from '../components/RequirementFlag'
import ProtoTooltipTrigger from './ProtoTooltip'

function formatTooltipLine(badge, surface) {
  const modePrefix = surface === 'catalog' ? 'Eligible for' : 'Satisfies'
  const groupText = badge.groups.map((g) => g.groupName).join(', ')
  return `${modePrefix} ${badge.programName} (${badge.meta.typeLabel}): ${groupText}`
}

function shortenGroupName(name) {
  const clean = String(name || '').trim()
  if (clean.length <= 13) return clean
  // Keep readable short form for Term micro-chips
  if (clean.includes('Elective')) return 'Electives'
  if (clean.includes('Humanities')) return 'HUM'
  if (clean.includes('Natural Science')) return 'NS'
  if (clean.includes('Social Science')) return 'SS'
  if (clean.includes('Quantitative')) return 'QR'
  if (clean.includes('Writing')) return 'WR'
  if (clean.includes('Foundations')) return 'Found.'
  if (clean.includes('Domain')) return 'Domain'
  if (clean.includes('Math & Theory')) return 'Theory'
  return `${clean.slice(0, 11)}…`
}

function TooltipList({ badges, surface }) {
  return (
    <div className="proto-tooltip-list">
      <div className="proto-tooltip-heading">
        {surface === 'catalog' ? 'Program Eligibility' : 'Degree Audit Attribution'}
      </div>
      {badges.map((b) => (
        <div key={b.programId} className="proto-tooltip-row">
          <span className="proto-tooltip-dot" style={{ backgroundColor: b.meta.color }} />
          <span>
            <strong>{b.programName}</strong>
            <span className="proto-tooltip-groups">
              {' '}
              — {b.groups.map((g) => g.groupName).join(', ')}
            </span>
          </span>
        </div>
      ))}
    </div>
  )
}

export default function ProtoCourseCard({
  variant,
  surface, // 'term' | 'transfer' | 'catalog'
  course,
  badges = [],
  onSelectCourse,
  onClickCourse,
  onInspectRequirement,
  isReadOnly = false,
}) {
  const {
    code,
    name,
    credits,
    description,
    isTransfer,
    satisfiesCourse,
    validation,
  } = course

  let cardExtraClass = ''
  if (validation?.hasFlag) {
    if (validation.overallStatus === 'UNSATISFIED') {
      cardExtraClass = ' has-unsatisfied-req'
    } else if (validation.overallStatus === 'WAIVED') {
      cardExtraClass = ' has-waived-req'
    }
  }

  // Variant A & Variant E: Inline Abbreviated Pills (E adds Variant C's segmented right-edge color rail on Term cards)
  if (variant === 'A' || variant === 'E') {
    const visibleBadges = surface === 'term' ? badges.slice(0, 2) : badges
    const overflowBadges = surface === 'term' ? badges.slice(2) : []

    return (
      <div
        className={`course proto-card proto-card-${variant} proto-surface-${surface} ${onClickCourse ? 'clickable' : ''}${cardExtraClass}`}
        onClick={onClickCourse ? () => onClickCourse(course) : undefined}
      >
        <div className="courseHeader">
          <h1 className="name">{name}</h1>
          {isTransfer && <span className="transferBadge">Transfer</span>}
        </div>

        <h3 className="code">{code}</h3>

        {badges.length > 0 && (
          <div className="proto-badges-A" onClick={(e) => e.stopPropagation()}>
            {visibleBadges.map((b) => (
              <ProtoTooltipTrigger
                key={b.programId}
                className="proto-pill-A"
                style={{
                  '--badge-color': b.meta.color,
                  '--badge-rgb': b.meta.rgb,
                }}
                ariaLabel={formatTooltipLine(b, surface)}
                tooltipContent={<TooltipList badges={[b]} surface={surface} />}
              >
                {surface === 'term' ? b.meta.abbr : b.meta.shortName}
              </ProtoTooltipTrigger>
            ))}
            {overflowBadges.length > 0 && (
              <ProtoTooltipTrigger
                className="proto-pill-A proto-pill-overflow"
                ariaLabel={`${overflowBadges.length} more matching programs`}
                tooltipContent={<TooltipList badges={overflowBadges} surface={surface} />}
              >
                +{overflowBadges.length}
              </ProtoTooltipTrigger>
            )}
          </div>
        )}

        <RequirementFlag
          validation={validation}
          course={course}
          onInspect={onInspectRequirement}
        />

        <p className="credits" title={`${credits} Credit${credits === 1 ? '' : 's'}`}>
          <span className="credits-full">Credits: {credits}</span>
          <span className="credits-compact">{credits} cr</span>
        </p>
        {satisfiesCourse && (
          <p className="satisfiesCourse">
            <strong>Satisfies:</strong> {satisfiesCourse}
          </p>
        )}
        <p className="description">{description}</p>

        {onSelectCourse && (
          <button
            className="addCourse"
            disabled={isReadOnly}
            onClick={(e) => {
              e.stopPropagation()
              onSelectCourse(course)
            }}
          >
            Add Course to Schedule
          </button>
        )}

        {variant === 'E' && surface === 'term' && badges.length > 0 && (
          <div className="proto-C-rail" aria-hidden="true">
            {badges.map((b) => (
              <span
                key={b.programId}
                className="proto-C-rail-seg"
                style={{ backgroundColor: b.meta.color }}
              />
            ))}
          </div>
        )}
      </div>
    )
  }

  // Variant B: Two-Row Term Tray + Dedicated Full-Card Footer
  if (variant === 'B') {
    if (surface === 'term') {
      return (
        <div
          className={`course proto-card proto-card-B proto-surface-term ${onClickCourse ? 'clickable' : ''}${cardExtraClass}`}
          onClick={onClickCourse ? () => onClickCourse(course) : undefined}
        >
          <div className="proto-B-top-row">
            <h3 className="code">{code}</h3>
            <div className="proto-B-top-right">
              <RequirementFlag
                validation={validation}
                course={course}
                onInspect={onInspectRequirement}
              />
              <span className="proto-B-credits">{credits} cr</span>
            </div>
          </div>

          {badges.length > 0 && (
            <div className="proto-B-tray" onClick={(e) => e.stopPropagation()}>
              {badges.map((b) => (
                <ProtoTooltipTrigger
                  key={b.programId}
                  className="proto-pill-B"
                  style={{
                    '--badge-color': b.meta.color,
                    '--badge-rgb': b.meta.rgb,
                  }}
                  ariaLabel={formatTooltipLine(b, surface)}
                  tooltipContent={<TooltipList badges={[b]} surface={surface} />}
                >
                  {b.meta.shortName}
                </ProtoTooltipTrigger>
              ))}
            </div>
          )}
        </div>
      )
    }

    return (
      <div
        className={`course proto-card proto-card-B proto-surface-${surface} ${onClickCourse ? 'clickable' : ''}${cardExtraClass}`}
        onClick={onClickCourse ? () => onClickCourse(course) : undefined}
      >
        <div className="courseHeader">
          <h1 className="name">{name}</h1>
          {isTransfer && <span className="transferBadge">Transfer</span>}
        </div>

        <h3 className="code">{code}</h3>
        <p className="credits" title={`${credits} Credit${credits === 1 ? '' : 's'}`}>
          <span className="credits-full">Credits: {credits}</span>
          <span className="credits-compact">{credits} cr</span>
        </p>
        {satisfiesCourse && (
          <p className="satisfiesCourse">
            <strong>Satisfies:</strong> {satisfiesCourse}
          </p>
        )}
        <p className="description">{description}</p>

        {badges.length > 0 && (
          <div className="proto-B-footer" onClick={(e) => e.stopPropagation()}>
            <span className="proto-B-footer-label">
              {surface === 'catalog' ? 'Eligible for:' : 'Counts toward:'}
            </span>
            <div className="proto-B-tray">
              {badges.map((b) => (
                <ProtoTooltipTrigger
                  key={b.programId}
                  className="proto-pill-B"
                  style={{
                    '--badge-color': b.meta.color,
                    '--badge-rgb': b.meta.rgb,
                  }}
                  ariaLabel={formatTooltipLine(b, surface)}
                  tooltipContent={<TooltipList badges={[b]} surface={surface} />}
                >
                  {b.meta.shortName}
                </ProtoTooltipTrigger>
              ))}
            </div>
          </div>
        )}

        {onSelectCourse && (
          <button
            className="addCourse"
            disabled={isReadOnly}
            onClick={(e) => {
              e.stopPropagation()
              onSelectCourse(course)
            }}
          >
            Add Course to Schedule
          </button>
        )}
      </div>
    )
  }

  // Variant C: Color Dots & Legend (Zero-text encoding on Term cards + quiet swatch tags on full cards)
  if (variant === 'C') {
    if (surface === 'term') {
      return (
        <div
          className={`course proto-card proto-card-C proto-surface-term ${onClickCourse ? 'clickable' : ''}${cardExtraClass}`}
          onClick={onClickCourse ? () => onClickCourse(course) : undefined}
        >
          <h3 className="code">{code}</h3>

          <RequirementFlag
            validation={validation}
            course={course}
            onInspect={onInspectRequirement}
          />

          <div className="proto-C-right">
            {badges.length > 0 && (
              <ProtoTooltipTrigger
                className="proto-C-dots"
                ariaLabel={badges.map((b) => b.programName).join(', ')}
                tooltipContent={<TooltipList badges={badges} surface={surface} />}
              >
                {badges.map((b) => (
                  <span
                    key={b.programId}
                    className="proto-C-dot"
                    style={{ backgroundColor: b.meta.color }}
                  />
                ))}
              </ProtoTooltipTrigger>
            )}
            <span className="proto-C-credits">{credits} cr</span>
          </div>

          {badges.length > 0 && (
            <div className="proto-C-rail" aria-hidden="true">
              {badges.map((b) => (
                <span
                  key={b.programId}
                  className="proto-C-rail-seg"
                  style={{ backgroundColor: b.meta.color }}
                />
              ))}
            </div>
          )}
        </div>
      )
    }

    return (
      <div
        className={`course proto-card proto-card-C proto-surface-${surface} ${onClickCourse ? 'clickable' : ''}${cardExtraClass}`}
        onClick={onClickCourse ? () => onClickCourse(course) : undefined}
      >
        <div className="courseHeader">
          <h1 className="name">{name}</h1>
          {isTransfer && <span className="transferBadge">Transfer</span>}
        </div>

        <h3 className="code">{code}</h3>
        <p className="credits" title={`${credits} Credit${credits === 1 ? '' : 's'}`}>
          <span className="credits-full">Credits: {credits}</span>
          <span className="credits-compact">{credits} cr</span>
        </p>

        {badges.length > 0 && (
          <div className="proto-C-swatches" onClick={(e) => e.stopPropagation()}>
            {badges.map((b) => (
              <ProtoTooltipTrigger
                key={b.programId}
                className="proto-C-swatch-tag"
                ariaLabel={formatTooltipLine(b, surface)}
                tooltipContent={<TooltipList badges={[b]} surface={surface} />}
              >
                <span className="proto-C-dot" style={{ backgroundColor: b.meta.color }} />
                <span>{b.meta.shortName}</span>
              </ProtoTooltipTrigger>
            ))}
          </div>
        )}

        {satisfiesCourse && (
          <p className="satisfiesCourse">
            <strong>Satisfies:</strong> {satisfiesCourse}
          </p>
        )}
        <p className="description">{description}</p>

        {onSelectCourse && (
          <button
            className="addCourse"
            disabled={isReadOnly}
            onClick={(e) => {
              e.stopPropagation()
              onSelectCourse(course)
            }}
          >
            Add Course to Schedule
          </button>
        )}
      </div>
    )
  }

  // Variant D: Program + Group Context Chips (Solid = Core all_of, Dashed = Elective/Pool; Alert-first header)
  if (surface === 'term') {
    return (
      <div
        className={`course proto-card proto-card-D proto-surface-term ${onClickCourse ? 'clickable' : ''}${cardExtraClass}`}
        onClick={onClickCourse ? () => onClickCourse(course) : undefined}
      >
        <div className="proto-D-header">
          <div className="proto-D-title">
            <h3 className="code">{code}</h3>
            <span className="proto-D-credits">{credits} cr</span>
          </div>
          <RequirementFlag
            validation={validation}
            course={course}
            onInspect={onInspectRequirement}
          />
        </div>

        {badges.length > 0 && (
          <div className="proto-D-chips" onClick={(e) => e.stopPropagation()}>
            {badges.map((b) => {
              const primaryGroup = b.groups[0]
              const isCore = b.groups.some((g) => g.groupType === 'all_of')
              return (
                <ProtoTooltipTrigger
                  key={b.programId}
                  className={`proto-chip-D ${isCore ? 'core' : 'elective'}`}
                  style={{
                    '--badge-color': b.meta.color,
                    '--badge-rgb': b.meta.rgb,
                  }}
                  ariaLabel={formatTooltipLine(b, surface)}
                  tooltipContent={
                    <div className="proto-tooltip-list">
                      <div className="proto-tooltip-heading">
                        {isCore ? 'Core Requirement (all_of)' : 'Elective / Pool Requirement'}
                      </div>
                      <div className="proto-tooltip-row">
                        <span className="proto-tooltip-dot" style={{ backgroundColor: b.meta.color }} />
                        <span>
                          <strong>{b.programName}</strong> — {b.groups.map((g) => g.groupName).join(', ')}
                        </span>
                      </div>
                    </div>
                  }
                >
                  <span className="proto-D-prog">{b.meta.abbr}</span>
                  <span className="proto-D-sep">·</span>
                  <span className="proto-D-group">{shortenGroupName(primaryGroup?.groupName)}</span>
                </ProtoTooltipTrigger>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  return (
    <div
      className={`course proto-card proto-card-D proto-surface-${surface} ${onClickCourse ? 'clickable' : ''}${cardExtraClass}`}
      onClick={onClickCourse ? () => onClickCourse(course) : undefined}
    >
      <div className="courseHeader">
        <h1 className="name">{name}</h1>
        {isTransfer && <span className="transferBadge">Transfer</span>}
      </div>

      <h3 className="code">{code}</h3>
      <p className="credits" title={`${credits} Credit${credits === 1 ? '' : 's'}`}>
        <span className="credits-full">Credits: {credits}</span>
        <span className="credits-compact">{credits} cr</span>
      </p>
      {satisfiesCourse && (
        <p className="satisfiesCourse">
          <strong>Satisfies:</strong> {satisfiesCourse}
        </p>
      )}
      <p className="description">{description}</p>

      {badges.length > 0 && (
        <div className="proto-D-panel" onClick={(e) => e.stopPropagation()}>
          <div className="proto-D-panel-title">
            {surface === 'catalog' ? 'Program Eligibility' : 'Degree Audit Match'}
          </div>
          <div className="proto-D-panel-rows">
            {badges.map((b) => {
              const isCore = b.groups.some((g) => g.groupType === 'all_of')
              return (
                <ProtoTooltipTrigger
                  key={b.programId}
                  className={`proto-D-panel-chip ${isCore ? 'core' : 'elective'}`}
                  style={{
                    '--badge-color': b.meta.color,
                    '--badge-rgb': b.meta.rgb,
                  }}
                  ariaLabel={formatTooltipLine(b, surface)}
                  tooltipContent={<TooltipList badges={[b]} surface={surface} />}
                >
                  <span className={`proto-D-kind-mark ${isCore ? 'core' : 'elective'}`} />
                  <strong>{b.meta.shortName}</strong>
                  <span className="proto-D-panel-group">
                    {b.groups.map((g) => g.groupName).join(', ')}
                  </span>
                </ProtoTooltipTrigger>
              )
            })}
          </div>
        </div>
      )}

      {onSelectCourse && (
        <button
          className="addCourse"
          disabled={isReadOnly}
          onClick={(e) => {
            e.stopPropagation()
            onSelectCourse(course)
          }}
        >
          Add Course to Schedule
        </button>
      )}
    </div>
  )
}
