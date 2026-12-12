import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const role = v.union(v.literal("student"), v.literal("teacher"), v.literal("admin"));
export const status = v.union(v.literal("pending"), v.literal("published"));

export default defineSchema({
  schools: defineTable({ name: v.string(), code: v.string() }).index("by_code", ["code"]),
  memberships: defineTable({
    subject: v.string(),
    schoolId: v.id("schools"),
    role,
    premium: v.optional(v.boolean()),
  }).index("by_subject", ["subject"]),
  curriculum: defineTable({
    schoolId: v.id("schools"),
    fixtureId: v.string(),
    title: v.string(),
    page: v.number(),
    excerpt: v.string(),
    status,
    grade: v.optional(v.string()),
    course: v.optional(v.string()),
    language: v.optional(v.union(v.literal("en"), v.literal("rw"))),
    searchText: v.optional(v.string()),
  })
    .index("by_school", ["schoolId"])
    .index("by_scope", ["schoolId", "status", "grade", "course"])
    .index("by_school_and_fixture", ["schoolId", "fixtureId"])
    .searchIndex("by_search_text", {
      searchField: "searchText", filterFields: ["schoolId", "status", "grade", "course"],
    }),
  assignments: defineTable({
    schoolId:v.id("schools"), grade:v.string(), course:v.string(), title:v.string(),
    question:v.string(), choices:v.array(v.string()), correct:v.number(), teacher:v.string(),
  }).index("by_scope",["schoolId","grade","course"]),
  attempts: defineTable({
    schoolId:v.id("schools"), assignment:v.id("assignments"), student:v.string(),
    name:v.string(), course:v.string(), topic:v.string(), selected:v.number(), correct:v.boolean(),
  }).index("by_assignment_student",["assignment","student"]).index("by_school",["schoolId"]),
  turns: defineTable({
    schoolId: v.id("schools"),
    student: v.string(),
    question: v.string(),
    reply: v.string(),
  }).index("by_school_student", ["schoolId", "student"]),
});
