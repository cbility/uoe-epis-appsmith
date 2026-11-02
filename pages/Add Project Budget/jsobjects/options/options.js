export default {
	priority: Options_Priority.data?.map(row => ({label: row.priority_name, value: row.priority_name})),
	network_area: Options_NetworkArea.data?.map(row => ({label: row.network_area_name, value: row.network_area_id})),
	work_type: Options_WorkType.data?.map(row => ({label: row.work_type_name, value: row.work_type_id})),
	work_type_source: Options_WorkType.data?.map(row => ({label: row.work_type_source, value: row.work_type_source})),
	work_type_year: Options_WorkType.data?.map(row => ({label: row.work_type_year, value: row.work_type_year})),
	project_type: Options_WorkType.data?.map(row => ({label: row.project_type_name, value: row.work_type_id})),
	persistence_factor: Options_WorkType.data?.map(row => ({label: row.persistence_factor + " years", value: row.work_type_id})),
	buildings: Options_Buildings.data?.map(row => ({label: row["bl.name"] , value: +row["bl.bl_id"]})),
	project_work: Options_ProjectWork.data.map(row => ({label: row.description_of_work , value: row.project_work_id})),
	funding_source: Options_FundingSource.data.map(row => ({label: row.fund_name , value: row.funding_source_id}))
};