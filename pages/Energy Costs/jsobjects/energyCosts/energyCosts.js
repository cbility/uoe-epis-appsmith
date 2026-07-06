export default {
	newEnergyCostData: {},
	newEnergyCostRows: [],
	insertedEnergyCosts: [],

	async getNewEnergyCostData () {
		energyCosts.newEnergyCostData = {
			campusId: select_newCampus.selectedOptionValue,
			emissionSourceId: select_newEmissionSource.selectedOptionValue
		};
		return energyCosts.newEnergyCostData;
	},

	async addNewEnergyCosts() {
		const data = await energyCosts.getNewEnergyCostData();
		//begin transaction
		try {
			await BEGIN.run();
			if (data.emissionSourceId === "") {
				//create new emission source
				try {
					const result = await insertEmissionSource.run();
					energyCosts.newEnergyCostData.emissionSourceId = result[0].emissionsourceid;
				} catch (error) {
					throw new Error(`${error.message} | ${insertEmissionSource.data}`)
				}
			}

			//insert emission factors using newly created items
			energyCosts.newEnergyCostRows = table_newEnergyCosts.tableData.map( (tableRow) => 				[`'${energyCosts.newEnergyCostData.campusId}'`,
																																																 `'${energyCosts.newEnergyCostData.emissionSourceId}'`,
																																																 `'${tableRow["Year"]}'`,
																																																 `'${tableRow["Energy Cost (net £/kWh)"]}'` 
																																																])
			//insert and display rows to user
			try {
				const result = await insertNewEnergyCosts.run();
				energyCosts.insertedEnergyCosts = result;
			} catch (error) {
				throw new Error(`${error.message} | ${insertNewEnergyCosts.data}`)
			}

			//change to Review and Submit tab
			energyCosts.addNewEnergyCostTab = "Review"
			//wait for user to commit or rollback via buttons
		} catch (error) {
			showAlert(error.message, "error");
			ROLLBACK.run();
		}
	},

	newEnergyCostFormIsNotValid:
	(select_newSourceCategory.selectedOptionLabel === "" && !input_newSourceCategory.isDisabled) ||
	(select_newCampus.selectedOptionLabel === "") ||
	(select_newEmissionSource.selectedOptionLabel === "" && !input_newSource.isDisabled),

	newEnergyCostsTabs: {emissionSourceCategory: "Select", emissionSource: 'Select'},

	addNewEnergyCostTab : "Input",


	getEnergyCostCsv () {
		const jsonData = selectEnergyCosts.data; 
		const csvData = "year,netunitcost (£/kWh)\n" + jsonData.map(row => `${row.year},${row.netunitcost}`).join('\n');
		return csvData;
	}
}