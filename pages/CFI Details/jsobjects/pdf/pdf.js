export default {
    async exportCFI() {
        showAlert("Starting CFI PDF export...", "warning")
        try {
            const [headers, work, assessments, funding, costs, deliveryRisks, masterplanningRisks, team, programme, approvals] = await Promise.all([
                Export_CFI.run(),
                Export_Work.run(),
                Export_Assessments.run(),
                Select_BudgetContribution.run(),
                Export_Costs.run(),
                Select_DRiskQuestionAnswers.run(),
                Select_MRiskQuestionAnswers.run(),
                Export_Team.run(),
                Select_Programme.run(),
                Select_Approvals.run()
            ]);
            if (headers.length !== 1) {
                throw new Error("Could not load a single CFI for export.");
            }
            const [cfi] = headers;
            const myProject = !cfi.is_internal && projects.myProjectCore.find(row => String(row.project_code) === String(cfi.project_code));
            const projectName = (cfi.is_internal ? cfi.energy_project_name : myProject?.project_name) || "Unnamed project";
            const groupByWork = rows => {
                const groups = new Map();
                for (const row of rows) {
                    const key = String(row.project_work_id);
                    if (!groups.has(key)) groups.set(key, []);
                    groups.get(key).push(row);
                }
                return groups;
            };
            const assessmentByWork = groupByWork(assessments);
            const fundingByWork = groupByWork(funding);
            const costsByWork = groupByWork(costs);

            const doc = new jspdf.jsPDF({ format: "a4", unit: "mm", compress: true });
            const margin = 17;
            const pageWidth = doc.internal.pageSize.getWidth();
            const pageHeight = doc.internal.pageSize.getHeight();
            const textWidth = pageWidth - 2 * margin;
            const navy = "#041E42";
            const bodyColour = "#252A30";
            const ruleColour = "#CBD5DF";
            const headerHeight = 22;
            const contentTop = headerHeight + 8;
            let cursor = contentTop;
            const missing = value => value == null || value === "";
            const display = value => missing(value) ? "Not recorded" : String(value);
            const footer = `EPIS | ${display(cfi.project_code)} | ${projectName} | CFI Version ${display(cfi.cfi_version_number)} | CFI No. ${cfi.cfi_no}`;
            doc.setFont("helvetica", "normal");
            doc.setFontSize(8);
            const footerLines = doc.splitTextToSize(footer, textWidth);
            const footerTop = pageHeight - 9 - footerLines.length * 4;
            const bottom = footerTop - 10;
            const amount = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" });
            const decimal = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 2 });
            const money = value => missing(value) ? null : amount.format(value);
            const quantity = (value, unit) => missing(value) ? null : `${decimal.format(value)}${unit ? ` ${unit}` : ""}`;
            const date = value => {
                if (missing(value)) return null;
                const parsed = new Date(value);
                return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleDateString("en-GB", { timeZone: "Europe/London" });
            };
            const ensureSpace = height => {
                if (cursor + height <= bottom || cursor === contentTop) return;
                doc.addPage();
                cursor = contentTop;
            };
            const text = (value, size = 10, bold = false) => {
                const lineHeight = size * 0.47;
                doc.setFont("helvetica", bold ? "bold" : "normal");
                doc.setFontSize(size);
                doc.setTextColor(bold ? navy : bodyColour);
                for (const line of doc.splitTextToSize(display(value), textWidth)) {
                    ensureSpace(lineHeight);
                    doc.text(line, margin, cursor, { baseline: "top" });
                    cursor += lineHeight;
                }
            };
            const heading = (title, size = 15) => {
                ensureSpace(size * 0.47 + 13);
                cursor += 4;
                text(title, size, true);
                cursor += 2;
            };
            const section = title => {
                ensureSpace(42);
                cursor += 5;
                doc.setFillColor(navy);
                doc.rect(margin, cursor, textWidth, 9, "F");
                doc.setFont("helvetica", "bold");
                doc.setFontSize(12);
                doc.setTextColor("#FFFFFF");
                doc.text(title, margin + 3, cursor + 2, { baseline: "top" });
                cursor += 12;
            };
            const workHeading = title => {
                ensureSpace(25);
                cursor += 4;
                doc.setDrawColor(navy);
                doc.setLineWidth(0.4);
                doc.line(margin, cursor, pageWidth - margin, cursor);
                heading(title, 12);
            };
            const field = (label, value) => {
                const labelWidth = 58;
                const padding = 2;
                const lineHeight = 4.5;
                doc.setFontSize(10);
                doc.setFont("helvetica", "bold");
                const labels = doc.splitTextToSize(display(label), labelWidth - 2 * padding);
                doc.setFont("helvetica", "normal");
                const values = doc.splitTextToSize(display(value), textWidth - labelWidth - 2 * padding);
                const lineCount = Math.max(labels.length, values.length);
                const rowHeight = lineCount * lineHeight + 2 * padding;
                ensureSpace(rowHeight <= bottom - contentTop ? rowHeight : lineHeight + 2 * padding);
                for (let offset = 0; offset < lineCount;) {
                    const lines = Math.min(lineCount - offset, Math.floor((bottom - cursor - 2 * padding) / lineHeight));
                    const height = lines * lineHeight + 2 * padding;
                    doc.setDrawColor(ruleColour);
                    doc.setLineWidth(0.2);
                    doc.setFillColor("#EEF2F6");
                    doc.rect(margin, cursor, labelWidth, height, "FD");
                    doc.rect(margin + labelWidth, cursor, textWidth - labelWidth, height, "S");
                    doc.setFont("helvetica", "bold");
                    doc.setTextColor(navy);
                    const labelLines = labels.slice(offset, offset + lines);
                    if (!labelLines.length && offset >= labels.length) {
                        labelLines.push(...labels.slice(0, lines));
                    }
                    labelLines.forEach((line, index) => doc.text(line, margin + padding, cursor + padding + index * lineHeight, { baseline: "top" }));
                    doc.setFont("helvetica", "normal");
                    doc.setTextColor(bodyColour);
                    values.slice(offset, offset + lines).forEach((line, index) => doc.text(line, margin + labelWidth + padding, cursor + padding + index * lineHeight, { baseline: "top" }));
                    cursor += height;
                    offset += lines;
                    if (offset < lineCount) ensureSpace(lineHeight + 2 * padding);
                }
            };
            const optional = (label, value) => {
                if (!missing(value)) field(label, value);
            };
            const rows = (entries, render, empty) => {
                if (!entries.length) text(empty);
                for (const entry of entries) {
                    render(entry);
                    cursor += 2;
                }
            };
            const metrics = record => {
                field("Simple payback", quantity(record.simple_payback_period, "years"));
                field("Simple marginal abatement cost", missing(record.simple_marginal_abatement_cost) ? null : `${money(record.simple_marginal_abatement_cost)} / tCO2e`);
                field("Approx. annual cost savings", money(record.approximate_annual_avoided_cost));
                field("Approx. annual emissions savings", quantity(record.approximate_annual_avoided_ghg, "tCO2e"));
                field("Expected lifetime cost savings", money(record.expected_lifetime_cost_savings));
                field("Expected lifetime emissions savings", quantity(record.expected_lifetime_ghg_savings, "tCO2e"));
            };

            section("Project Overview");
            field("Project", `${display(cfi.project_code)} | ${projectName}`);
            field("Project status", cfi.project_status);
            if (!cfi.is_internal) field("RIBA stage", myProject?.riba_stage);
            field("Project summary", cfi.project_summary);

            section("CFI Overview");
            field("CFI", `${cfi.cfi_no} | Version ${display(cfi.cfi_version_number)}`);
            field("CFI status", cfi.cfi_status_name);
            optional("Building", cfi.building_name);
            optional("Priority", cfi.priority_name);
            optional("Created", date(cfi.cfi_created_date));
            optional("Submitted", date(cfi.cfi_submission_date));
            optional("Submitted by", cfi.submitted_by);
            optional("Projected start", date(cfi.projected_start_date));
            optional("Projected completion", date(cfi.projected_completion_date));
            optional("Risk status", cfi.risk_status);
            optional("Key risks", cfi.key_risks);
            optional("Previous experience", cfi.previous_experience);
            optional("Revision notes", cfi.revision_notes);
            optional("Notes", cfi.notes);
            heading("Assessment", 11);
            metrics(cfi);
            heading("Funding", 11);
            field("Total funding", money(cfi.total_funding));
            if (cfi.cost_differs_funding === true) field("Funding differs from costs", "Yes");
            optional("Funding mismatch explanation", cfi.explain_cost_differs_funding);
            heading("Costs", 11);
            field("Total gross cost", money(cfi.total_cost));

            section("Delivery Risks");
            rows(deliveryRisks, risk => {
                heading(risk.risk_question || "Delivery risk", 10);
                field("Risk status", risk.risk_status ?? "Not answered");
                optional("Commentary", risk.commentary);
            }, "No delivery risk questions.");
            section("Masterplanning Risks");
            rows(masterplanningRisks, risk => {
                heading(risk.risk_question || "Masterplanning risk", 10);
                field("Answer", risk.question_answer == null ? "Not answered" : risk.question_answer ? "Yes" : "No");
                optional("Commentary", risk.commentary);
            }, "No masterplanning risk questions.");
            section("Project Team");
            if (!team.length) text("No team roles recorded.");
            for (const member of team) field(member.project_delivery_role, member.full_name ?? "Unassigned");
            section("Programme");
            rows(programme, milestone => {
                field(milestone.milestone, date(milestone.milestone_date) ?? "Not dated");
                optional("Commentary", milestone.commentary);
            }, "No programme milestones recorded.");
            section("Approval History");
            rows(approvals, approval => {
                heading(approval.approval_type || "Decision", 10);
                field("Date", date(approval.approval_date));
                field("Recorded by", approval.full_name);
                optional("Commentary", approval.commentary);
            }, "No approval decisions recorded.");

            section("Project Work");
            rows(work, item => {
                const key = String(item.project_work_id);
                workHeading(item.description_of_work || "Work description not recorded");
                optional("Work type", item.work_type_name);
                optional("Network area", item.network_area_name);
                optional("Persistence", quantity(item.persistence_factor, "years"));
                optional("Legacy funding source", item.legacy_funding_source);
                heading("Assessment", 11);
                metrics(item);
                rows(assessmentByWork.get(key) ?? [], assessment => {
                    heading(assessment.utility || "Assessment record", 10);
                    field("Baseline annual demand", quantity(assessment.baseline_demand_per_annum, assessment.unit));
                    optional("Baseline measurement type", assessment.baseline_measurement_type);
                    field("Post-project annual demand", quantity(assessment.post_project_demand_per_annum, assessment.unit));
                    optional("Post-project measurement type", assessment.post_project_measurement_type);
                    optional("Baseline lifetime cost", money(assessment.stated_baseline_lt_cost));
                    optional("Post-project lifetime cost", money(assessment.stated_post_project_lt_cost));
                    optional("Baseline lifetime emissions", quantity(assessment.stated_baseline_lt_ghg_emissions, "tCO2e"));
                    optional("Post-project lifetime emissions", quantity(assessment.stated_post_project_lt_ghg_emissions, "tCO2e"));
                    field("Expected annual demand savings", quantity(assessment.expected_annual_demand_savings, assessment.unit));
                    field("Expected annual cost savings", money(assessment.expected_annual_cost_savings));
                    field("Expected annual emissions savings", quantity(assessment.expected_annual_ghg_savings, "tCO2e"));
                    optional("Calculated on", date(assessment.calculation_date));
                    optional("Calculated by", assessment.calculated_by);
                    optional("Savings start", date(assessment.est_savings_start));
                    optional("Savings end", date(assessment.est_savings_end));
                    optional("Emissions factor group", assessment.stated_ghg_emission_factor_group);
                    optional("Emissions data source", assessment.stated_ghg_emission_data_source);
                    optional("Source URL", assessment.stated_ghg_emission_data_source_url);
                }, "No assessments recorded.");
                heading("Funding", 11);
                field("Work funding total", money(item.total_funding));
                rows(fundingByWork.get(key) ?? [], contribution => {
                    field(contribution.fund_name || "Fund", money(contribution.funding_amount));
                    optional("Department", contribution.department);
                    optional("Section", contribution.section);
                    optional("Parent fund", contribution.parent_fund);
                    optional("Budget holder", contribution.budget_holder);
                }, "No funding lines recorded.");
                heading("Costs", 11);
                field("Work gross cost total", money(item.total_cost));
                rows(costsByWork.get(key) ?? [], cost => {
                    heading(cost.cost_type || "Cost line", 10);
                    field("Net cost", money(cost.net_cost));
                    field("Gross cost", money(cost.gross_cost));
                    optional("Actual or estimate", cost.actual_or_estimate);
                    optional("Commentary", cost.commentary);
                }, "No cost lines recorded.");
            }, "No project work recorded.");

            const banner = branding.uoe_banner;
            const image = doc.getImageProperties(banner);
            const bannerHeight = 13;
            const bannerWidth = bannerHeight * image.width / image.height;
            const pages = doc.getNumberOfPages();
            for (let page = 1; page <= pages; page++) {
                doc.setPage(page);
                doc.setFillColor("#223147");
                doc.rect(0, 0, pageWidth, headerHeight, "F");
                doc.addImage(banner, "WEBP", margin, (headerHeight - bannerHeight) / 2, bannerWidth, bannerHeight, "uoe-banner");
                doc.setDrawColor(ruleColour);
                doc.setLineWidth(0.2);
                doc.line(margin, footerTop - 2, pageWidth - margin, footerTop - 2);
                doc.setFont("helvetica", "normal");
                doc.setFontSize(8);
                doc.setTextColor(navy);
                doc.text(`Page ${page} of ${pages}`, pageWidth - margin, footerTop - 6, { align: "right", baseline: "top" });
                footerLines.forEach((line, index) => doc.text(line, margin, footerTop + index * 4, { baseline: "top" }));
            }

            const londonTime = new Intl.DateTimeFormat("en-GB", {
                timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit",
                hour: "2-digit", minute: "2-digit", hourCycle: "h23"
            });
            const { year, month, day, hour, minute } = Object.fromEntries(londonTime.formatToParts(new Date()).map(part => [part.type, part.value]));
            const filenamePart = value => String(value ?? "").trim().replace(/[<>:"/\\|?*\u0000-\u001f\s]+/g, "-").replace(/^[.-]+|[.-]+$/g, "");
            const filename = `${filenamePart(cfi.project_code) || "No-project-code"}_${filenamePart(projectName) || "Unnamed-project"}_CFI-v${filenamePart(cfi.cfi_version_number) || "unknown"}_${year}-${month}-${day}-${hour}.${minute}.pdf`;
            const dataUri = doc.output("datauristring").replace(/;filename=[^;]+(?=;base64,)/, "");
            showAlert("Created CFI PDF. Opening...", "success")
            await download(dataUri, filename, "application/pdf");
        } catch (err) {
            showAlert(err.message, "error");
            throw err;
        }
    },
}