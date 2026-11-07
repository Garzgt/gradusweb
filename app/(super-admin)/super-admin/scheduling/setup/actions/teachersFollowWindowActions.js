"use server";
import { revalidatePath } from "next/cache";
import { updateIgnoreTeacherWindow } from "../../../../../../lib/schedulingHours";

export async function setTeachersFollowWindow(value) {
  const result = await updateIgnoreTeacherWindow(value);
  if (result.success) revalidatePath("/super-admin/scheduling/setup");
  return result;
}
