export default {
	projects: Options_Projects.data?.map(row => ({label: (row.project_code ? `${row.project_code}: ` : "") + row.project_name, value: row.project_id})),
	priority: Options_Priority.data?.map(row => ({label: row.priority_name , value: row.priority_name})),
	};
