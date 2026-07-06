export default {
	internalProjectStatus: InternalStatusSelect.data.map(row => ({label: row.internal_status_name, value: row.internal_status_name})),
	internalProjectRiskStatus: InternalRiskStatusSelect.data.map(row => ({label: row.internal_risk_status_name, value: row.internal_risk_status_name})),
	myVar2: {},
	myFun1 () {
		//	write code here
		//	this.myVar1 = [1,2,3]
	},
	async myFun2 () {
		//	use async-await or promises
		//	await storeValue('varName', 'hello world')
	}
}