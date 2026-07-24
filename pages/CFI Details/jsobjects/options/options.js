export default {
	priority: Options_Priority.data?.map(row => ({label: row.priority_name , value: row.priority_name})),
	buildings: Options_Buildings.data?.map(row => ({label: row["bl.name"] , value: +row["bl.bl_id"]})),
	};
