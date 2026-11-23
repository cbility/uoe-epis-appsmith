export default {
	async getMyprojectCore() {
		try {
			const response = await Get_MyProjectCore.run();
			const data = response.trim()
			.split('\n')
			.map(line => JSON.parse(line));
			return data
		} catch(err) {
			showAlert("Failed to get myProject data from lakehouse: " + err.message, "error");
			throw err;
		}
	},
	getCFIs() {
		return Select_CFIs.data.map((cfiRow) => {
			const matchedProject = this.getMyprojectCore.data?.find(myProjectRow => cfiRow.project_code == myProjectRow.project_code);
			return {
				...cfiRow,
				myProject: matchedProject,
				project: cfiRow.is_internal ? (cfiRow.project_code ?? "(Code not set)") + ": " + cfiRow.energy_project_name :  (cfiRow.project_code) + ": " + matchedProject?.project_name ?? "(No match on myProject)"
			};
		}); 
	}
}
