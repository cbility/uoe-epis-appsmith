export default {
	projects_view: _.zipObject(Descriptions_ProjectsView.data?.map(row => row.column_name), Descriptions_ProjectsView.data.map(row => row.comment))
}