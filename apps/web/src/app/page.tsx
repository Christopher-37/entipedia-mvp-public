import Link from "next/link";
import Image from "next/image";
import { FolderKanban, Users, FolderOpen } from "lucide-react";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-8 bg-[#F9FAFB]">
      <div className="max-w-5xl w-full space-y-12">
        <div className="text-center space-y-4">
          <div className="flex items-center justify-center gap-4 mb-4">
            <div className="relative w-16 h-16">
              <Image
                src="/entipedia-logo.png"
                alt="Entipedia Logo"
                fill
                className="object-contain"
                priority
                sizes="64px"
              />
            </div>
            <h1 className="text-5xl font-bold text-[#1A1A1A]">
              <span className="text-[#F5C400]">Enti</span>pedia
            </h1>
          </div>
          <h2 className="text-3xl font-bold text-[#1A1A1A]">
            Welcome to Entipedia
          </h2>
          <p className="text-lg text-[#6D6D6D]">
            Your all-in-one workspace for managing projects, clients, and files. Choose a module below to get started.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Link
            href="/projects"
            className="group bg-white rounded-xl border border-gray-200 p-8 transition-all hover:shadow-lg hover:border-[#F5C400]"
          >
            <div className="flex flex-col items-center text-center space-y-4">
              <div className="w-16 h-16 bg-[#F5C400] rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                <FolderKanban className="w-8 h-8 text-[#1A1A1A]" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-[#1A1A1A] mb-2">Projects</h3>
                <p className="text-sm text-[#6D6D6D]">
                  Manage your company projects with visual Kanban boards. Track progress, priorities, and deadlines.
                </p>
              </div>
              <span className="text-[#F5C400] font-semibold flex items-center gap-2 group-hover:gap-3 transition-all">
                Open <span className="text-lg">→</span>
              </span>
            </div>
          </Link>

          <Link
            href="/clients"
            className="group bg-white rounded-xl border border-gray-200 p-8 transition-all hover:shadow-lg hover:border-[#2FB7A3]"
          >
            <div className="flex flex-col items-center text-center space-y-4">
              <div className="w-16 h-16 bg-[#2FB7A3] rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                <Users className="w-8 h-8 text-white" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-[#1A1A1A] mb-2">Clients</h3>
                <p className="text-sm text-[#6D6D6D]">
                  Organize client information efficiently. Track client types, contract values, and project timelines.
                </p>
              </div>
              <span className="text-[#2FB7A3] font-semibold flex items-center gap-2 group-hover:gap-3 transition-all">
                Open <span className="text-lg">→</span>
              </span>
            </div>
          </Link>

          <Link
            href="/files"
            className="group bg-white rounded-xl border border-gray-200 p-8 transition-all hover:shadow-lg hover:border-[#1A1A1A]"
          >
            <div className="flex flex-col items-center text-center space-y-4">
              <div className="w-16 h-16 bg-[#1A1A1A] rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                <FolderOpen className="w-8 h-8 text-[#F5C400]" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-[#1A1A1A] mb-2">Files</h3>
                <p className="text-sm text-[#6D6D6D]">
                  Store and manage all your project files in one place. Easy upload, download, and organization.
                </p>
              </div>
              <span className="text-[#1A1A1A] font-semibold flex items-center gap-2 group-hover:gap-3 transition-all">
                Open <span className="text-lg">→</span>
              </span>
            </div>
          </Link>
        </div>

        <div className="flex justify-center gap-8 text-sm text-[#6D6D6D] pt-8">
          <span className="transition-colors">
            Help Center
          </span>
          <span className="transition-colors">
            Terms of Service
          </span>
          <span className="transition-colors">
            Support
          </span>
        </div>
      </div>
    </div>
  );
}
