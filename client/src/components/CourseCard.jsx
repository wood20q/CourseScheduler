import RequirementFlag from './RequirementFlag';
import BadgeTooltipTrigger from './BadgeTooltipTrigger';
import {
    formatBadgeAriaLabel,
    formatBadgeGroups,
    formatOverflowBadgeAriaLabel,
} from '../utils/badgeMeta';

function BadgeTooltipList({ badges, badgeContext, heading = null }) {
    return (
        <div className="degree-badge-tooltip-list">
            {heading && <div className="degree-badge-tooltip-heading">{heading}</div>}
            {badges.map((badge) => {
                const prefix = badgeContext === 'catalog' ? 'Eligible for' : 'Satisfies';
                const typeLabel = badge?.meta?.typeLabel || 'Program';
                const groupsText = formatBadgeGroups(badge);
                return (
                    <div key={badge.programId} className="degree-badge-tooltip-row">
                        <span
                            className="degree-badge-tooltip-dot"
                            style={{ backgroundColor: badge?.meta?.color || 'var(--blue)' }}
                            aria-hidden="true"
                        />
                        <span className="degree-badge-tooltip-text">
                            {prefix} <strong>{badge?.programName || 'Program'}</strong> ({typeLabel})
                            {groupsText ? (
                                <>
                                    {': '}
                                    <span className="degree-badge-tooltip-groups">{groupsText}</span>
                                </>
                            ) : null}
                        </span>
                    </div>
                );
            })}
        </div>
    );
}

function CourseCard({ 
    course,
    code: propCode, 
    name: propName, 
    credits: propCredits, 
    description: propDescription, 
    isTransfer: propIsTransfer, 
    institution: propInstitution, 
    satisfiesCourse: propSatisfiesCourse, 
    validation: propValidation,
    degreeBadges = [],
    badgeContext = 'catalog',
    surface = 'catalog',
    onInspectProgramBadge,
    onInspectRequirement,
    onSelectCourse, 
    onClickCourse,
    isReadOnly = false
}) {
    const code = course?.code ?? propCode;
    const name = course?.name ?? propName;
    const credits = course?.credits ?? propCredits;
    const description = course?.description ?? propDescription;
    const isTransfer = course?.isTransfer ?? propIsTransfer;
    const institution = course?.institution ?? propInstitution;
    const satisfiesCourse = course?.satisfiesCourse ?? propSatisfiesCourse;
    const validation = course?.validation ?? propValidation;

    const courseObj = course || { name, code, credits, description, isTransfer, institution, satisfiesCourse, validation };

    let cardExtraClass = '';
    if (validation?.hasFlag) {
        if (validation.overallStatus === 'UNSATISFIED') {
            cardExtraClass = ' has-unsatisfied-req';
        } else if (validation.overallStatus === 'WAIVED') {
            cardExtraClass = ' has-waived-req';
        }
    }

    const isTermSurface = surface === 'term';
    const badgesClass = degreeBadges.length > 0 ? ' has-degree-badges' : '';
    const visibleBadges = isTermSurface ? degreeBadges.slice(0, 2) : degreeBadges;
    const overflowBadges = isTermSurface ? degreeBadges.slice(2) : [];

    return (
        <div 
            className={`course ${onClickCourse ? 'clickable' : ''}${cardExtraClass}${badgesClass}`}
            onClick={onClickCourse ? () => onClickCourse(courseObj) : undefined}
        >
            <div className="courseHeader">
                <h1 className="name">{name}</h1>
                {isTransfer && <span className="transferBadge">Transfer</span>}
            </div>

            <h3 className="code">{code}</h3>

            {degreeBadges.length > 0 && (
                <div className="degree-badges" onClick={(e) => e.stopPropagation()}>
                    {visibleBadges.map((badge) => (
                        <BadgeTooltipTrigger
                            key={badge.programId}
                            className="degree-badge-pill"
                            style={{
                                '--badge-color': badge.meta.color,
                                '--badge-rgb': badge.meta.rgb,
                            }}
                            ariaLabel={formatBadgeAriaLabel(badge, badgeContext)}
                            tooltipContent={<BadgeTooltipList badges={[badge]} badgeContext={badgeContext} />}
                            onClick={(e) => {
                                e.stopPropagation();
                                onInspectProgramBadge?.(badge.programId);
                            }}
                        >
                            {isTermSurface ? badge.meta.abbr : badge.meta.shortName}
                        </BadgeTooltipTrigger>
                    ))}
                    {overflowBadges.length > 0 && (
                        <BadgeTooltipTrigger
                            className="degree-badge-pill degree-badge-overflow"
                            ariaLabel={formatOverflowBadgeAriaLabel(overflowBadges)}
                            pinnable
                            tooltipContent={
                                <BadgeTooltipList
                                    badges={overflowBadges}
                                    badgeContext={badgeContext}
                                    heading="More Matching Programs"
                                />
                            }
                        >
                            +{overflowBadges.length}
                        </BadgeTooltipTrigger>
                    )}
                </div>
            )}

            <RequirementFlag 
                validation={validation} 
                course={courseObj} 
                onInspect={onInspectRequirement} 
            />

            <p className="credits" title={`${credits} Credit${credits === 1 ? '' : 's'}`}>
                <span className="credits-full">Credits: {credits}</span>
                <span className="credits-compact">{credits} cr</span>
            </p>
            {satisfiesCourse && <p className="satisfiesCourse"><strong>Satisfies:</strong> {satisfiesCourse}</p>}
            <p className="description">{description}</p>
            {/* Will only be there when its in available courses */}
            {onSelectCourse && (
                <button 
                    className="addCourse" 
                    disabled={isReadOnly}
                    onClick={(e) => {
                        e.stopPropagation();
                        onSelectCourse(courseObj);
                    }}
                >
                    Add Course to Schedule
                </button>
            )}
            {isTermSurface && degreeBadges.length > 0 && (
                <div className="degree-badge-rail" aria-hidden="true">
                    {degreeBadges.map((badge) => (
                        <span
                            key={badge.programId}
                            className="degree-badge-rail-seg"
                            style={{ backgroundColor: badge.meta.color }}
                        />
                    ))}
                </div>
            )}
        </div>
    )
}

export default CourseCard;
