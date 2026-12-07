import RequirementFlag from './RequirementFlag';
import { formatBadgeAriaLabel, formatOverflowBadgeAriaLabel } from '../utils/badgeMeta';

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
                        <button
                            key={badge.programId}
                            type="button"
                            className="degree-badge-pill"
                            style={{
                                '--badge-color': badge.meta.color,
                                '--badge-rgb': badge.meta.rgb,
                            }}
                            aria-label={formatBadgeAriaLabel(badge, badgeContext)}
                            onClick={(e) => {
                                e.stopPropagation();
                                if (onInspectProgramBadge) {
                                    onInspectProgramBadge(badge.programId);
                                }
                            }}
                        >
                            {isTermSurface ? badge.meta.abbr : badge.meta.shortName}
                        </button>
                    ))}
                    {overflowBadges.length > 0 && (
                        <button
                            type="button"
                            className="degree-badge-pill degree-badge-overflow"
                            aria-label={formatOverflowBadgeAriaLabel(overflowBadges)}
                            onClick={(e) => {
                                e.stopPropagation();
                            }}
                        >
                            +{overflowBadges.length}
                        </button>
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
