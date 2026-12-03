const degreePrograms = [
    {
        id: 'gened-core',
        name: 'General Education',
        type: 'gened',
        totalCreditsMin: 36,
        groups: [
            {
                id: 'gened-hum',
                name: 'Humanities & Arts',
                type: 'filter_credits',
                attributes: ['HUM'],
                minCredits: 1.5
            },
            {
                id: 'gened-ns',
                name: 'Natural Science',
                type: 'filter_credits',
                attributes: ['NS'],
                minCredits: 2.0
            },
            {
                id: 'gened-ss',
                name: 'Social Science',
                type: 'filter_credits',
                attributes: ['SS'],
                minCredits: 1.5
            },
            {
                id: 'gened-qr',
                name: 'Quantitative Reasoning',
                type: 'filter_credits',
                attributes: ['QR'],
                minCredits: 1.0
            },
            {
                id: 'gened-wr',
                name: 'Writing & Communication',
                type: 'filter_credits',
                attributes: ['WR'],
                minCredits: 1.0
            }
        ]
    },
    {
        id: 'cs-major',
        name: 'Computer Science',
        type: 'major',
        groups: [
            {
                id: 'cs-core',
                name: 'CS Core',
                type: 'all_of',
                courses: ['CS120', 'CS220', 'CS240', 'CS310', 'CS350', 'MATH101']
            },
            {
                id: 'cs-math-theory',
                name: 'Math & Theory',
                type: 'pick_from',
                courses: ['MATH215', 'MATH230', 'MATH240', 'CS320'],
                minCourses: 2
            },
            {
                id: 'cs-electives',
                name: 'Upper-Level CS Electives',
                type: 'filter_credits',
                departments: ['CS'],
                minLevel: 200,
                minCredits: 2.0
            }
        ]
    },
    {
        id: 'math-major',
        name: 'Mathematics',
        type: 'major',
        groups: [
            {
                id: 'math-core',
                name: 'Math Core',
                type: 'all_of',
                courses: ['MATH101', 'MATH102', 'MATH215', 'MATH230']
            },
            {
                id: 'math-applied-cognate',
                name: 'Applied & Cognate',
                type: 'pick_from',
                courses: ['MATH240', 'PHYS200', 'CS120', 'ECO201'],
                minCourses: 2
            },
            {
                id: 'math-electives',
                name: 'Upper-Level Math Electives',
                type: 'filter_credits',
                departments: ['MATH'],
                minLevel: 300,
                minCredits: 2.0
            }
        ]
    },
    {
        id: 'ds-major',
        name: 'Data Science',
        type: 'major',
        groups: [
            {
                id: 'ds-foundations',
                name: 'Foundations',
                type: 'all_of',
                courses: ['CS120', 'CS220', 'MATH101', 'MATH215', 'MATH240', ['CS310', 'CS370']]
            },
            {
                id: 'ds-domain-apps',
                name: 'Domain Applications',
                type: 'pick_from',
                courses: ['ECO201', 'PSY101', 'SOC101', 'BIO105', 'ENV101'],
                minCredits: 1.5
            },
            {
                id: 'ds-electives',
                name: 'Upper-Level Quantitative Electives',
                type: 'filter_credits',
                departments: ['CS', 'MATH'],
                minLevel: 300,
                minCredits: 2.0
            }
        ]
    },
    {
        id: 'cs-minor',
        name: 'Computer Science Minor',
        type: 'minor',
        groups: [
            {
                id: 'cs-minor-core',
                name: 'Core',
                type: 'all_of',
                courses: ['CS120', 'CS220']
            },
            {
                id: 'cs-minor-electives',
                name: 'Electives',
                type: 'filter_credits',
                departments: ['CS'],
                minLevel: 200,
                minCredits: 2.0
            }
        ]
    },
    {
        id: 'math-minor',
        name: 'Mathematics Minor',
        type: 'minor',
        groups: [
            {
                id: 'math-minor-core',
                name: 'Core',
                type: 'all_of',
                courses: ['MATH101', 'MATH215']
            },
            {
                id: 'math-minor-electives',
                name: 'Electives',
                type: 'filter_credits',
                departments: ['MATH'],
                minLevel: 200,
                minCredits: 2.0
            }
        ]
    }
];

module.exports = degreePrograms;
