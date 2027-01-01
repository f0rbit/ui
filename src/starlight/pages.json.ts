/// <reference path="./virtual.d.ts" />
import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import sidebar from "virtual:f0rbit-docs/sidebar";
import { groupPages, type PageEntry } from "./page-groups";

export const prerender = true;

type Doc = {
	id: string;
	filePath?: string;
	data: {
		title: string;
		description?: string;
		draft?: boolean;
		sidebar?: { order?: number; hidden?: boolean };
	};
};

const listed = (doc: Doc) => doc.data.draft !== true && doc.id !== "404" && !doc.id.endsWith("/404");

const toPage = (doc: Doc) => ({
	id: doc.id === "index" ? "" : doc.id,
	file: doc.filePath?.replace(/^.*?content\/docs\//, "").replace(/\.[^./]+$/, "") ?? doc.id,
	order: doc.data.sidebar?.order,
	hidden: doc.data.sidebar?.hidden,
	title: doc.data.title,
	description: doc.data.description,
});

export const GET: APIRoute = async () => {
	const docs: readonly Doc[] = await getCollection("docs");
	const pages: PageEntry[] = groupPages(sidebar, docs.filter(listed).map(toPage)).map(
		({ id, title, description, group }) => ({ title, description, group, path: id === "" ? "" : `${id}/` }),
	);
	return Response.json(pages);
};
