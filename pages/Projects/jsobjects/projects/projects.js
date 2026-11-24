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
	async getProjects() {
		const myProjectCore = await this.getMyprojectCore();
		const episProjects = await Select_Project.run();
		return episProjects.map((projectRow) => {
			const matchedProject = myProjectCore?.find(myProjectRow => projectRow.project_code == myProjectRow.project_code);
			return {
				...projectRow,
				riba_stage: projectRow.is_internal ? "-" : matchedProject?.riba_stage ?? "(No match on myProject)",
				project_name: projectRow.is_internal ? projectRow.energy_project_name : matchedProject?.project_name ?? "(No match on myProject)",
				myproject_url: projectRow.is_internal ? "" : matchedProject?.myproject_url ?? "",
			};
		}); 
	}
}
