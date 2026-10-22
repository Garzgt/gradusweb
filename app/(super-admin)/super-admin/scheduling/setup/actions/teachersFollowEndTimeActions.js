"use server";
import { revalidatePath } from "next/cache";
import { updateIgnoreTeacherWindowEnd } from "../../../../../../lib/schedulingHours";

export async function setTeachersFollowEndTime(value) {
  const result = await updateIgnoreTeacherWindowEnd(value);
  if (result.success) revalidatePath("/super-admin/scheduling/setup");
  return result;
}
