export default {
	newEmissionFactorData: {},
	newEmissionFactorRows: [],
	insertedEmissionFactors: [],

	async getNewEmissionFactorData () {
		emissionFactors.newEmissionFactorData = {
			emissionFactorTypeId: select_newFactorType.selectedOptionValue,
			emissionSourceId: select_newEmissionSource.selectedOptionValue,
			dataSourceId: select_newDataSource.selectedOptionValue
		};
		return emissionFactors.newEmissionFactorData;
	},

	async addNewEmissionFactor() {
		const data = await emissionFactors.getNewEmissionFactorData();
		//begin transaction
		try {
			await BEGIN.run();
			if (data.emissionFactorTypeId === "") {
				//create new emission factor type
				try {
					const result = await insertEmissionFactorType.run();
					emissionFactors.newEmissionFactorData.emissionFactorTypeId = result[0].emissionfactortypeid;
				} catch (error) {
					throw new Error(`${error.message} | ${insertEmissionFactorType.data}`)
				}
			}
			if (data.emissionSourceId === "") {
				//create new emission source
				try {
					const result = await insertEmissionSource.run();
					emissionFactors.newEmissionFactorData.emissionSourceId = result[0].emissionsourceid;
				} catch (error) {
					throw new Error(`${error.message} | ${insertEmissionSource.data}`)
				}
			}
			if (data.dataSourceId === "") {
				//create new data source
				try {
					const result = await insertDataSource.run();
					emissionFactors.newEmissionFactorData.dataSourceId = result[0].emissionfactordatasourceid;
				} catch (error) {
					throw new Error(`${error.message} | ${insertDataSource.data}`)
				}
			}
			//insert emission factors using newly created items
			emissionFactors.newEmissionFactorRows = table_newEmissionFactors.tableData.map( (tableRow) => 				[`'${emissionFactors.newEmissionFactorData.dataSourceId}'`,	
																																																						 `'${emissionFactors.newEmissionFactorData.emissionSourceId}'`,														
																																																						 `'${tableRow["Year"]}'`,
																																																						 `'${tableRow["Emission Factor (kgCO2e/kWh)"]}'`,
																																																						 `'${emissionFactors.newEmissionFactorData.emissionFactorTypeId}'`])
			//insert and display rows to user
			try {
				const result = await insertNewEmissionFactors.run();
				emissionFactors.insertedEmissionFactors = result;
			} catch (error) {
				throw new Error(`${error.message} | ${insertNewEmissionFactors.data}`)
			}

			//change to Review and Submit tab
			emissionFactors.addNewEmissionFactorTab = "Review"
			//wait for user to commit or rollback via buttons
		} catch (error) {
			showAlert(error.message, "error");
			ROLLBACK.run();
		}
	},

	newEmissionFactorFormIsNotValid: 
	(select_newSourceCategory.selectedOptionLabel === "" && !input_newSourceCategory.isDisabled) ||
	(select_newFactorType.selectedOptionLabel === "" && !input_newFactorType.isDisabled) ||
	(select_newEmissionSource.selectedOptionLabel === "" && !input_newSource.isDisabled) ||
	(select_newDataSource.selectedOptionLabel === "" && !input_newDataSource.isDisabled) ||
	!select_newScope.isValid,

	newEmissionFactorInputs: {emissionSourceCategory: "Select", emissionFactorType: "Select", emissionSource: 'Select', dataSource: 'Select'},

	addNewEmissionFactorTab : "Input",

	getSelectedScopes() {
		const selectedEmissionFactorType = getEmissionActivity.data.find(row => 
																																				row.emissionfactortypeid === select_newFactorType.selectedOptionValue
																																			 );
		const selectedScopes = [];
		if (selectedEmissionFactorType?.inscope1) selectedScopes.push(1);
		if (selectedEmissionFactorType?.inscope2) selectedScopes.push(2);
		if (selectedEmissionFactorType?.inscope3) selectedScopes.push(3);
		return selectedScopes;
	},

	getEmissionFactorCsv () {
		const jsonData = selectEmissionFactors.data; 
		const csvData = "year, co2eemissionfactor\n" + jsonData.map(row => `${row.year},${row.co2eemissionfactor}`).join('\n');
		return csvData;
	}
}