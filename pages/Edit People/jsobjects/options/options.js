export default {
	internalProjectStatus: Options_InternalStatus.data?.map(row => ({label: row.internal_status_name, value: row.internal_status_name})),
	internalProjectRiskStatus: Options_InternalRiskStatus.data?.map(row => ({label: row.internal_risk_status_name, value: row.internal_risk_status_name})),
	internalWorkScheme: Options_InternalWorkScheme.data?.map(row => ({label: row.internal_work_scheme_name, value: row.internal_work_scheme_name})),
	projects: Options_Project.data?.map(row => ({label: row.project, value: row.project_id})),
	};
