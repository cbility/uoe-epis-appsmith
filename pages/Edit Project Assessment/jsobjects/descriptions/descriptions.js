export default {
	cfi: _.zipObject(Descriptions_CFI.data?.map(row => row.column_name), Descriptions_CFI.data.map(row => row.comment)),
	projects: _.zipObject(Descriptions_ProjectsView.data?.map(row => row.column_name), Descriptions_ProjectsView.data.map(row => row.comment))
}