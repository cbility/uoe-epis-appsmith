export default {
	isLoading: true,
	myProjectCore: [],
	projects: [],
	allProjects: [],
	async init() {
		await this.setMyprojectCore();
		await this.setProjects();
		await this.setAllProjects();
		this.isLoading = false;
	},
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
	async setMyprojectCore() {
		this.myProjectCore = await this.getMyprojectCore();
	},
	async setProjects() {
		this.projects = await this.getProjects(Select_Project);
	},
	async setAllProjects() {
		this.allProjects = await this.getProjects(Options_Project);
	},

	async getProjects(query) {
		const episProjects = await query.run();
		const _projects = episProjects.map((projectRow) => {
			const matchedProject = this.myProjectCore?.find(myProjectRow => projectRow.project_code == myProjectRow.project_code);
			return {
				...projectRow,
				riba_stage: projectRow.is_internal ? "-" : matchedProject?.riba_stage ?? "(No match on myProject)",
				project_name: projectRow.is_internal ? projectRow.energy_project_name : matchedProject?.project_name ?? "(No match on myProject)",
				myproject_url: projectRow.is_internal ? "" : matchedProject?.myproject_url ?? "",
				project: (projectRow.project_code ?? "") + ": " + (projectRow.is_internal ? projectRow.energy_project_name ?? "" : matchedProject?.project_name ?? "(No match on myProject)"),
			};
		}); 
		return _projects;
	}
}
