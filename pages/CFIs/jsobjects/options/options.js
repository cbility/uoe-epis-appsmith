export default {
	projects: projects.allProjects?.map(row => ({label: row.project, value: row.project_id})),
	priority: Options_Priority.data?.map(row => ({label: row.priority_name , value: row.priority_name})),
	};
