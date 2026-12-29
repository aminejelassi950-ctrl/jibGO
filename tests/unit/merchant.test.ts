import { describe, expect, it } from "vitest";
import { initialPricing, sellingPrice } from "@/modules/merchant/pricing";
import { menuCommand } from "@/modules/merchant/schema";
import { productImage } from "@/modules/catalog/schema";

describe("merchant pricing and validation",()=>{
  it("uses exact millime tier boundaries",()=>{
    expect([3999,4000,10000,10001,15000,15001].map(cost=>sellingPrice(cost,initialPricing)-cost)).toEqual([500,1000,1000,1500,1500,2000]);
  });
  it("rejects provider supplied public prices and markup",()=>{
    expect(menuCommand.safeParse({action:"saveProduct",name:"Test",categoryId:"c123456789012345678901234",description:"",cost:4000,available:true,ingredients:[],harissaDefault:null,supplements:[],sellingPriceMillimes:4000}).success).toBe(false);
  });
  it("accepts only approved catalog paths and internal product photos",()=>{
    expect(productImage.safeParse("/api/catalog/photo/c123456789012345678901234?v=00000000-0000-4000-a000-000000000000").success).toBe(true);
    expect(productImage.safeParse("https://example.com/image").success).toBe(false);
  });
});
