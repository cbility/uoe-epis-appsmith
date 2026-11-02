export default {

	addSection() {
		try {
			options.section.push({label: Input_Section.text, value: Input_Section.text});
			showAlert("New Section added and available to select", "success");
			closeModal(Modal_AddSection.name);
		} catch (err) {
			showAlert("Error while adding new Section: " + err.message, "error");
		}
	},
	addDepartment() {
		try {
			options.department.push({label: Input_Department.text, value: Input_Department.text});
			showAlert("New Department added and available to select", "success");
			closeModal(Modal_AddDepartment.name);
		} catch (err) {
			showAlert("Error while adding new Department: " + err.message, "error");
		}
	}
}