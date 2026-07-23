export default {
	cfi: _.zipObject(Descriptions_CFI.data?.map(row => row.column_name), Descriptions_CFI.data.map(row => row.comment))
}