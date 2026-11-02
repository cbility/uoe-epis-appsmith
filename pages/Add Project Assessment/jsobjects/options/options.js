export default {
	priority: Options_Priority.data?.map(row => ({label: row.priority_name, value: row.priority_name})),
	network_area: Options_NetworkArea.data?.map(row => ({label: row.network_area_name, value: row.network_area_id})),
	utility: Options_Utility.data?.map(row => ({label: row.emission_source_name, value: row.emission_source_id})),
	work_type: Options_WorkType.data?.map(row => ({label: row.work_type_name, value: row.work_type_id})),
	work_type_source: Options_WorkType.data?.map(row => ({label: row.work_type_source, value: row.work_type_source})),
	work_type_year: Options_WorkType.data?.map(row => ({label: row.work_type_year, value: row.work_type_year})),
	project_type: Options_WorkType.data?.map(row => ({label: row.project_type_name, value: row.work_type_id})),
	persistence_factor: Options_WorkType.data?.map(row => ({label: row.persistence_factor + " years", value: row.work_type_id})),
	buildings: Options_Buildings.data?.map(row => ({label: row["bl.name"] , value: +row["bl.bl_id"]})),
	measurement_type: [{value: "Measurement", label: "Measurement"}, {"value": "Estimate", label: "Estimate"}],
	employee: Options_Employee.data?.map(row => ({label: row.full_name , value: row.employee_id})),
	emission_factor_data_source: Options_EmissionFactorSource.data?.map(row =>  ({label: row.data_source_name, value: row.emission_factor_data_source_id})),
	emission_factor_group: Options_EmissionFactorGroup.data?.map(row => ({label: row.emission_factor_group_name, value: row.emission_factor_group_id})),
	cost_category:  Options_CostCategory.data?.map(row => ({label: row.cost_category, value: row.cost_category_id})),
	project_work:  Options_ProjectWork.data?.map(row => ({label: row.description_of_work, value: row.project_work_id}))
};