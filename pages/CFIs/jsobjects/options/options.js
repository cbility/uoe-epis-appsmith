export default {
	projects: Options_Projects.data?.map(row => ({label: `${row.project_code}: ${row.project_name}`, value: row.project_id})),
	};
