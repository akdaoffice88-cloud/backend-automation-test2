import React, { useState } from "react";
import { useAppContext } from "../lib/context";
import { Button, Input, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Badge, Card, CardHeader, CardTitle, CardContent, Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, Label } from "../components/ui";
import { User, Role } from "../lib/types";
import { Plus, Pencil, Trash2, AlertCircle } from "lucide-react";

const ROLES: Role[] = ["Admin", "DMS", "Cashier", "Finance", "Insurance", "RTO", "Delivery", "PSF", "CCM", "Accounts", "Bank"];

export default function Users() {
  const { users, addUser, updateUser, deleteUser, currentUser, branches, addBranch, deleteBranch } = useAppContext();
  
  const [activeTab, setActiveTab] = useState<"users" | "branches">("users");

  const [isNewUserOpen, setIsNewUserOpen] = useState(false);
  const [newUser, setNewUser] = useState<Partial<User>>({
    name: "", email: "", password: "", role: "DMS", isActive: true, branchIds: []
  });

  const [isEditUserOpen, setIsEditUserOpen] = useState(false);
  const [userToEdit, setUserToEdit] = useState<User | null>(null);

  const [isDeleteUserOpen, setIsDeleteUserOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState<User | null>(null);

  const [isDeleteBranchOpen, setIsDeleteBranchOpen] = useState(false);
  const [branchToDelete, setBranchToDelete] = useState<string | null>(null);

  const [isNewBranchOpen, setIsNewBranchOpen] = useState(false);
  const [newBranch, setNewBranch] = useState({ name: "", code: "" });

  const [isEditBranchOpen, setIsEditBranchOpen] = useState(false);
  const [branchToEdit, setBranchToEdit] = useState<{id: string, name: string, code: string} | null>(null);

  const handleNewUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUser.name || !newUser.email || !newUser.password || !newUser.role) return;

    const user: any = {
      id: `U-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      name: newUser.name,
      email: newUser.email,
      password: newUser.password,
      role: newUser.role as Role,
      isActive: newUser.isActive ?? true,
      branchIds: newUser.branchIds || []
    };

    try {
      await addUser(user);
      setIsNewUserOpen(false);
      setNewUser({ name: "", email: "", password: "", role: "DMS", isActive: true, branchIds: [] });
    } catch (err: any) {
      alert(err.message || "Failed to add user");
    }
  };

  const handleNewBranchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBranch.name || !newBranch.code) return;

    try {
      await addBranch({
        id: `B-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        name: newBranch.name,
        code: newBranch.code
      });
      setIsNewBranchOpen(false);
      setNewBranch({ name: "", code: "" });
    } catch (err: any) {
      alert(err.message || "Failed to add branch");
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (userToEdit) {
      try {
        await updateUser(userToEdit.id, userToEdit);
        setIsEditUserOpen(false);
        setUserToEdit(null);
      } catch (err: any) {
        alert(err.message || "Failed to update user");
      }
    }
  };

  const handleEditBranchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (branchToEdit) {
      try {
        // @ts-ignore
        await updateBranch(branchToEdit.id, branchToEdit);
        setIsEditBranchOpen(false);
        setBranchToEdit(null);
      } catch (err: any) {
        alert(err.message || "Failed to update branch");
      }
    }
  };

  const confirmDelete = async () => {
    if (userToDelete) {
      try {
        await deleteUser(userToDelete.id);
        setIsDeleteUserOpen(false);
        setUserToDelete(null);
      } catch (err: any) {
        alert(err.message || "Failed to delete user");
      }
    }
  };

  const confirmDeleteBranch = async () => {
    if (branchToDelete) {
      try {
        await deleteBranch(branchToDelete);
        setIsDeleteBranchOpen(false);
        setBranchToDelete(null);
      } catch (err: any) {
        alert(err.message || "Failed to delete branch");
      }
    }
  };

  if (currentUser?.role !== "Admin") {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-slate-800">Access Denied</h2>
          <p className="text-slate-600 mt-2">You do not have permission to view this page.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h2 className="text-3xl font-bold tracking-tight">System Management</h2>
        
        <div className="flex gap-2">
          {activeTab === "users" ? (
            <Dialog open={isNewUserOpen} onOpenChange={setIsNewUserOpen}>
              <DialogTrigger asChild>
                <Button className="gap-2">
                  <Plus className="h-4 w-4" /> Add User
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add New User</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleNewUserSubmit} className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label>Name</Label>
                    <Input required value={newUser.name} onChange={e => setNewUser({...newUser, name: e.target.value})} />
                  </div>
                  <div className="space-y-2">
                    <Label>Email</Label>
                    <Input type="email" required value={newUser.email} onChange={e => setNewUser({...newUser, email: e.target.value})} />
                  </div>
                  <div className="space-y-2">
                    <Label>Password</Label>
                    <Input type="password" required value={newUser.password} onChange={e => setNewUser({...newUser, password: e.target.value})} />
                  </div>
                  <div className="space-y-2">
                    <Label>Role</Label>
                    <Select value={newUser.role} onValueChange={(val) => setNewUser({...newUser, role: val as Role})}>
                      <SelectTrigger><SelectValue placeholder="Select Role" /></SelectTrigger>
                      <SelectContent>
                        {ROLES.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Branches</Label>
                    <div className="border rounded-md p-2 max-h-40 overflow-y-auto space-y-2">
                      <div className="flex items-center gap-2">
                        <input 
                          type="checkbox" 
                          id="new-user-all-branches"
                          checked={!newUser.branchIds || newUser.branchIds.length === 0}
                          onChange={(e) => {
                            if (e.target.checked) setNewUser({...newUser, branchIds: []});
                          }}
                          className="w-4 h-4"
                        />
                        <Label htmlFor="new-user-all-branches" className="mb-0 font-normal">No Branch (Admin/Global)</Label>
                      </div>
                      {branches.map(b => (
                        <div key={b.id} className="flex items-center gap-2">
                          <input 
                            type="checkbox" 
                            id={`new-user-branch-${b.id}`}
                            checked={newUser.branchIds?.includes(b.id) || false}
                            onChange={(e) => {
                              const currentIds = newUser.branchIds || [];
                              if (e.target.checked) {
                                setNewUser({...newUser, branchIds: [...currentIds, b.id]});
                              } else {
                                setNewUser({...newUser, branchIds: currentIds.filter(id => id !== b.id)});
                              }
                            }}
                            className="w-4 h-4"
                          />
                          <Label htmlFor={`new-user-branch-${b.id}`} className="mb-0 font-normal">{b.name} ({b.code})</Label>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2 flex items-center gap-2">
                    <input type="checkbox" id="isActive" checked={newUser.isActive} onChange={e => setNewUser({...newUser, isActive: e.target.checked})} className="w-4 h-4" />
                    <Label htmlFor="isActive" className="mb-0">Active Account</Label>
                  </div>
                  <Button type="submit" className="w-full">Create User</Button>
                </form>
              </DialogContent>
            </Dialog>
          ) : (
            <Dialog open={isNewBranchOpen} onOpenChange={setIsNewBranchOpen}>
              <DialogTrigger asChild>
                <Button className="gap-2">
                  <Plus className="h-4 w-4" /> Add Branch
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add New Branch</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleNewBranchSubmit} className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label>Branch Name</Label>
                    <Input required value={newBranch.name} onChange={e => setNewBranch({...newBranch, name: e.target.value})} placeholder="e.g. Main Branch" />
                  </div>
                  <div className="space-y-2">
                    <Label>Branch Code (Location Code)</Label>
                    <Input required value={newBranch.code} onChange={e => setNewBranch({...newBranch, code: e.target.value})} placeholder="e.g. LOC001" />
                  </div>
                  <Button type="submit" className="w-full">Create Branch</Button>
                </form>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>

      <div className="flex gap-4 border-b border-slate-200">
        <button 
          className={`pb-2 px-1 font-medium text-sm border-b-2 transition-colors ${activeTab === 'users' ? 'border-primary text-primary' : 'border-transparent text-slate-600 hover:text-slate-700'}`}
          onClick={() => setActiveTab('users')}
        >
          Users
        </button>
        <button 
          className={`pb-2 px-1 font-medium text-sm border-b-2 transition-colors ${activeTab === 'branches' ? 'border-primary text-primary' : 'border-transparent text-slate-600 hover:text-slate-700'}`}
          onClick={() => setActiveTab('branches')}
        >
          Branches
        </button>
      </div>

      {activeTab === "users" ? (
        <Card className="border-slate-200 shadow-sm">
          <CardContent className="p-0">
            <div className="rounded-xl border-0 overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-slate-600 uppercase bg-slate-50/80 border-b border-slate-200 sticky top-0 backdrop-blur-sm">
                  <tr>
                    <th className="px-5 py-4 font-medium">Name</th>
                    <th className="px-5 py-4 font-medium">Email</th>
                    <th className="px-5 py-4 font-medium">Role</th>
                    <th className="px-5 py-4 font-medium">Branch</th>
                    <th className="px-5 py-4 font-medium">Status</th>
                    <th className="px-5 py-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((user) => (
                  <tr key={user.id} className="transition-colors hover:bg-slate-50">
                    <td className="px-5 py-4 font-semibold text-slate-900">{user.name}</td>
                    <td className="px-5 py-4 text-slate-600">{user.email}</td>
                    <td className="px-5 py-4">
                      <Badge variant="outline" className="bg-white">{user.role}</Badge>
                    </td>
                    <td className="px-5 py-4">
                      {user.branches && user.branches.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {user.branches.map(b => (
                            <Badge key={b.id} variant="secondary" className="text-xs bg-slate-100 text-slate-700 hover:bg-slate-200">
                              {b.name} ({b.code})
                            </Badge>
                          ))}
                        </div>
                      ) : (
                        <span className="text-slate-600 italic text-sm">Global</span>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <Badge className={`${user.isActive ? "bg-emerald-500 hover:bg-emerald-600" : "bg-slate-500 hover:bg-slate-600"} text-white border-transparent shadow-sm`}>
                        {user.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-amber-600 hover:text-amber-700 hover:bg-amber-50" onClick={() => { setUserToEdit(user); setIsEditUserOpen(true); }}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-50" onClick={() => { setUserToDelete(user); setIsDeleteUserOpen(true); }} disabled={user.id === currentUser?.id}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
      ) : (
        <Card className="border-slate-200 shadow-sm">
          <CardContent className="p-0">
            <div className="rounded-xl border-0 overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-slate-600 uppercase bg-slate-50/80 border-b border-slate-200 sticky top-0 backdrop-blur-sm">
                  <tr>
                    <th className="px-5 py-4 font-medium">Branch Name</th>
                    <th className="px-5 py-4 font-medium">Branch Code</th>
                    <th className="px-5 py-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {branches.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-5 py-8 text-center text-slate-600">
                        No branches found. Add a branch to get started.
                      </td>
                    </tr>
                  ) : (
                    branches.map((branch) => (
                      <tr key={branch.id} className="transition-colors hover:bg-slate-50">
                        <td className="px-5 py-4 font-semibold text-slate-900">{branch.name}</td>
                        <td className="px-5 py-4">
                          <Badge variant="outline" className="bg-white">{branch.code}</Badge>
                        </td>
                        <td className="px-5 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-amber-600 hover:text-amber-700 hover:bg-amber-50" onClick={() => {
                              setBranchToEdit(branch);
                              setIsEditBranchOpen(true);
                            }}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-50" onClick={() => {
                              setBranchToDelete(branch.id);
                              setIsDeleteBranchOpen(true);
                            }}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Edit User Dialog */}
      <Dialog open={isEditUserOpen} onOpenChange={(open) => {
        setIsEditUserOpen(open);
        if (!open) setUserToEdit(null);
      }}>
        {userToEdit && (
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit User</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleEditSubmit} className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Name</Label>
                <Input required value={userToEdit.name} onChange={e => setUserToEdit({...userToEdit, name: e.target.value})} />
              </div>
              <div className="space-y-2">
                <Label>Email</Label>
                <Input type="email" required value={userToEdit.email} onChange={e => setUserToEdit({...userToEdit, email: e.target.value})} />
              </div>
              <div className="space-y-2">
                <Label>Password (Leave blank to keep current)</Label>
                <Input type="password" value={userToEdit.password || ""} onChange={e => setUserToEdit({...userToEdit, password: e.target.value})} />
              </div>
              <div className="space-y-2">
                <Label>Role</Label>
                <Select value={userToEdit.role} onValueChange={(val) => setUserToEdit({...userToEdit, role: val as Role})}>
                  <SelectTrigger><SelectValue placeholder="Select Role" /></SelectTrigger>
                  <SelectContent>
                    {ROLES.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Branches</Label>
                <div className="border rounded-md p-2 max-h-40 overflow-y-auto space-y-2">
                  <div className="flex items-center gap-2">
                    <input 
                      type="checkbox" 
                      id="edit-user-all-branches"
                      checked={!userToEdit.branchIds || userToEdit.branchIds.length === 0}
                      onChange={(e) => {
                        if (e.target.checked) setUserToEdit({...userToEdit, branchIds: []});
                      }}
                      className="w-4 h-4"
                    />
                    <Label htmlFor="edit-user-all-branches" className="mb-0 font-normal">No Branch (Admin/Global)</Label>
                  </div>
                  {branches.map(b => (
                    <div key={b.id} className="flex items-center gap-2">
                      <input 
                        type="checkbox" 
                        id={`edit-user-branch-${b.id}`}
                        checked={userToEdit.branchIds?.includes(b.id) || false}
                        onChange={(e) => {
                          const currentIds = userToEdit.branchIds || [];
                          if (e.target.checked) {
                            setUserToEdit({...userToEdit, branchIds: [...currentIds, b.id]});
                          } else {
                            setUserToEdit({...userToEdit, branchIds: currentIds.filter(id => id !== b.id)});
                          }
                        }}
                        className="w-4 h-4"
                      />
                      <Label htmlFor={`edit-user-branch-${b.id}`} className="mb-0 font-normal">{b.name} ({b.code})</Label>
                    </div>
                  ))}
                </div>
              </div>
              <div className="space-y-2 flex items-center gap-2">
                <input type="checkbox" id="editIsActive" checked={userToEdit.isActive} onChange={e => setUserToEdit({...userToEdit, isActive: e.target.checked})} className="w-4 h-4" />
                <Label htmlFor="editIsActive" className="mb-0">Active Account</Label>
              </div>
              <Button type="submit" className="w-full">Save Changes</Button>
            </form>
          </DialogContent>
        )}
      </Dialog>

      {/* Delete User Dialog */}
      <Dialog open={isDeleteUserOpen} onOpenChange={(open) => {
        setIsDeleteUserOpen(open);
        if (!open) setUserToDelete(null);
      }}>
        {userToDelete && (
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="text-red-600">Confirm Deletion</DialogTitle>
            </DialogHeader>
            <div className="py-4">
              <p>Are you sure you want to delete user <strong>{userToDelete.name}</strong>?</p>
            </div>
            <div className="flex justify-end space-x-2">
              <Button variant="outline" onClick={() => setIsDeleteUserOpen(false)}>Cancel</Button>
              <Button variant="destructive" onClick={confirmDelete}>Delete User</Button>
            </div>
          </DialogContent>
        )}
      </Dialog>

      {/* Delete Branch Confirmation */}
      <Dialog open={isDeleteBranchOpen} onOpenChange={setIsDeleteBranchOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Branch Deletion</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-slate-600">Are you sure you want to delete this branch? This action cannot be undone and may affect users assigned to this branch.</p>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setIsDeleteBranchOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={confirmDeleteBranch}>Delete Branch</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Branch Dialog */}
      <Dialog open={isEditBranchOpen} onOpenChange={(open) => {
        setIsEditBranchOpen(open);
        if (!open) setBranchToEdit(null);
      }}>
        {branchToEdit && (
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit Branch</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleEditBranchSubmit} className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Branch Name</Label>
                <Input required value={branchToEdit.name} onChange={e => setBranchToEdit({...branchToEdit, name: e.target.value})} />
              </div>
              <div className="space-y-2">
                <Label>Branch Code (Location Code)</Label>
                <Input required value={branchToEdit.code} onChange={e => setBranchToEdit({...branchToEdit, code: e.target.value})} />
              </div>
              <Button type="submit" className="w-full">Save Changes</Button>
            </form>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
