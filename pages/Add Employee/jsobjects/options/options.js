export default {
	project_work: Options_ProjectWork.data.map(row => ({label: row.description_of_work , value: row.project_work_id})),
	funding_source: Options_FundingSource.data.map(row => ({label: row.fund_name , value: row.funding_source_id})),
	employee: Options_Employee.data.map(row => ({label: row.full_name + " | " + row.role, value: row.employee_id})),
	department: Options_Department.data.map(row => ({label: row.department, value: row.department})),
	section: Options_Section.data.map(row => ({label: row.section, value: row.section}))
};