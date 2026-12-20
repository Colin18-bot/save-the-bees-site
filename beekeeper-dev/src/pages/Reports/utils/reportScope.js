// Keep the report builder's available choices and scope consistent.
export function getReportFilterOptions(apiaries, hives, apiaryId, includeArchived) {
  const archivedApiaryIds = new Set(
    apiaries.filter((apiary) => apiary.archived_at).map((apiary) => String(apiary.id))
  );
  const availableApiaries = apiaries.filter((apiary) => includeArchived || !apiary.archived_at);
  const hivesForApiary = hives
    .filter((hive) => !apiaryId || String(hive.apiary_id) === String(apiaryId))
    .filter((hive) => includeArchived || (!hive.archived_at && !archivedApiaryIds.has(String(hive.apiary_id))))
    .map((hive) => ({
      ...hive,
      archiveLabel: Boolean(hive.archived_at || archivedApiaryIds.has(String(hive.apiary_id))),
    }));

  return { availableApiaries, hivesForApiary };
}

export function getReportScope(apiaryId, hiveId, apiaries, hives) {
  const hive = hives.find((row) => String(row.id) === String(hiveId));
  const scopedApiaryId = hive?.apiary_id || apiaryId;
  const apiary = apiaries.find((row) => String(row.id) === String(scopedApiaryId));
  const apiaryLabel = scopedApiaryId ? apiary?.name || "Selected apiary" : "All apiaries";
  const hiveLabel = hiveId ? hive?.name || "Selected hive" : "All hives";

  return { apiaryLabel, hiveLabel, reportScope: `${apiaryLabel} — ${hiveLabel}` };
}
