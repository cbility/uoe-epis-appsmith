export default {
	priority: Options_Priority.data?.map(row => ({label: row.priority_name , value: row.priority_name})),
	buildings: Options_Buildings.data?.map(row => ({label: row["bl.name"] , value: +row["bl.bl_id"]})),
	risk_status: Options_RiskStatus.data?.map(row => ({label: row.internal_risk_status_name , value: row.internal_risk_status_name}))
	};
