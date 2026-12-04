export default {
	priority: Options_Priority.data?.map(row => ({label: row.priority_name, value: row.priority_name})),
	network_area: Options_NetworkArea.data?.map(row => ({label: row.network_area_name, value: row.network_area_id})),
	work_type: Options_WorkType.data?.map(row => ({label: row.work_type_name, value: row.work_type_id})),
	project_type: Options_WorkType.data?.map(row => ({label: row.project_type_name, value: row.work_type_id})),
	persistence_factor: Options_WorkType.data?.map(row => ({label: row.persistence_factor + " years", value: row.work_type_id})),
	buildings: Options_Buildings.data?.map(row => ({label: row["bl.bl_id"] + " " + row["bl.name"] , value: +row["bl.bl_id"]})),
	risk_status: Options_RiskStatus.data?.map(row => ({label: row.internal_risk_status_name , value: row.internal_risk_status_name})),
	employee: Options_Employee.data?.map(row => ({label: row.full_name , value: row.employee_id})),
	employee_department: Options_Employee.data?.map(row => ({label: row.department , value: row.employee_id})),
	employee_section: Options_Employee.data?.map(row => ({label: row.section , value: row.employee_id})),
	projects: projects.allProjects?.map(row => ({label: row.project , value: row.project_id}))
};
