import RequirementFlag from './RequirementFlag';
import { formatBadgeAriaLabel } from '../utils/badgeMeta';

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

    const badgesClass = degreeBadges.length > 0 ? ' has-degree-badges' : '';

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
                    {degreeBadges.map((badge) => (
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
                            }}
                        >
                            {badge.meta.shortName}
                        </button>
                    ))}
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
        </div>
    )
}

export default CourseCard;
