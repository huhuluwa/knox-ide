import {readFileSync,writeFileSync} from 'node:fs'
import {NtExecutable,NtExecutableResource} from 'pe-library'
import {Resource,Data} from 'resedit'
const exe=NtExecutable.from(readFileSync('VSCodium.exe'),{ignoreCert:true})
const res=NtExecutableResource.from(exe)
const icons=Data.IconFile.from(readFileSync('resources/app/resources/win32/code.ico'))
const [group]=Resource.IconGroupEntry.fromEntries(res.entries)
Resource.IconGroupEntry.replaceIconsForResource(res.entries,group.id,group.lang,icons.icons.map(i=>i.data))
for(const vi of Resource.VersionInfo.fromEntries(res.entries)){
  vi.setProductVersion(1,0,0,0)
  vi.setFileVersion(1,0,0,0)
  for(const lang of vi.getAllLanguagesForStringValues()) vi.setStringValues(lang,{
    FileDescription:'Knox IDE',ProductName:'Knox IDE',InternalName:'Knox',
    OriginalFilename:'Knox.exe',CompanyName:'Knox',ProductVersion:'1.0.0',FileVersion:'1.0.0'
  })
  vi.outputToResourceEntries(res.entries)
}
res.outputResource(exe)
writeFileSync('Knox.exe',Buffer.from(exe.generate()))
